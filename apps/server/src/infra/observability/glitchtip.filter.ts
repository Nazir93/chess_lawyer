import { Catch, HttpException, HttpServer, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BaseExceptionFilter, HttpAdapterHost } from "@nestjs/core";
import { randomUUID } from "node:crypto";

/**
 * Forwards 5xx / unexpected errors to GlitchTip (Sentry-compatible store API).
 * Never attaches cookies, initData, phone, or tokens (AC-2).
 */
@Catch()
@Injectable()
export class GlitchtipExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(GlitchtipExceptionFilter.name);
  private readonly dsn: string;

  constructor(adapterHost: HttpAdapterHost, config: ConfigService) {
    super(adapterHost.httpAdapter as HttpServer);
    this.dsn = config.get<string>("GLITCHTIP_DSN") ?? "";
  }

  catch(exception: unknown, host: Parameters<BaseExceptionFilter["catch"]>[1]) {
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    if (status >= 500 && this.dsn) {
      const req = host.switchToHttp().getRequest<{
        requestId?: string;
        method?: string;
        url?: string;
      }>();
      void this.send(exception, {
        requestId: req.requestId,
        method: req.method,
        path: req.url,
      });
    }
    super.catch(exception, host);
  }

  private async send(
    exception: unknown,
    meta: { requestId?: string; method?: string; path?: string },
  ): Promise<void> {
    try {
      const parsed = parseSentryDsn(this.dsn);
      if (!parsed) return;
      const err =
        exception instanceof Error
          ? exception
          : new Error(typeof exception === "string" ? exception : "error");
      const event = {
        event_id: randomUUID().replace(/-/g, ""),
        timestamp: Date.now() / 1000,
        platform: "node",
        level: "error",
        server_name: "lcc-api",
        message: err.message,
        exception: {
          values: [
            {
              type: err.name,
              value: err.message,
              stacktrace: err.stack
                ? {
                    frames: err.stack
                      .split("\n")
                      .slice(1, 20)
                      .map((line) => ({ filename: line.trim() })),
                  }
                : undefined,
            },
          ],
        },
        tags: {
          request_id: meta.requestId ?? "",
          method: meta.method ?? "",
          path: sanitizePath(meta.path),
        },
      };
      const url = `${parsed.scheme}://${parsed.host}/api/${parsed.projectId}/store/`;
      await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=lcc/1, sentry_key=${parsed.publicKey}`,
        },
        body: JSON.stringify(event),
      });
    } catch (error) {
      this.logger.warn(
        `GlitchTip send failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
    }
  }
}

function sanitizePath(path: string | undefined): string {
  if (!path) return "";
  return path.split("?")[0] ?? "";
}

export function parseSentryDsn(
  dsn: string,
): { scheme: string; publicKey: string; host: string; projectId: string } | null {
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\//, "").split("/")[0];
    if (!projectId || !u.username) return null;
    return {
      scheme: u.protocol.replace(":", "") === "http" ? "http" : "https",
      publicKey: u.username,
      host: u.host,
      projectId,
    };
  } catch {
    return null;
  }
}
