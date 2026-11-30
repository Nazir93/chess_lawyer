import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";

@Injectable()
export class CaptchaClient {
  private readonly log = new Logger(CaptchaClient.name);

  constructor(private readonly config: ConfigService<AppEnv, true>) {}

  /**
   * Verify SmartCaptcha token. In non-production with empty server key,
   * accepts CAPTCHA_BYPASS_TOKEN via bypassHeader when set.
   */
  async verify(input: {
    token: string | undefined;
    bypassHeader: string | undefined;
    ip: string;
  }): Promise<boolean> {
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const serverKey = this.config.get("SMARTCAPTCHA_SERVER_KEY", { infer: true });
    const bypass = this.config.get("CAPTCHA_BYPASS_TOKEN", { infer: true });

    if (!serverKey) {
      if (appEnv === "production") {
        this.log.error("SMARTCAPTCHA_SERVER_KEY missing in production");
        return false;
      }
      if (bypass && input.bypassHeader && input.bypassHeader === bypass) {
        return true;
      }
      this.log.warn("Captcha bypass rejected (no key / no matching bypass token)");
      return false;
    }

    if (!input.token) return false;

    try {
      const body = new URLSearchParams({
        secret: serverKey,
        token: input.token,
        ip: input.ip,
      });
      const res = await fetch("https://smartcaptcha.yandexcloud.net/validate", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { status?: string };
      return data.status === "ok";
    } catch (error) {
      this.log.warn(
        `Captcha verify failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
      return false;
    }
  }
}
