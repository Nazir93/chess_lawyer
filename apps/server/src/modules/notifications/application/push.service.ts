import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as webpush from "web-push";
import type { AppEnv } from "../../../env.js";
import {
  PushSubscriptionStore,
  type PushKeys,
} from "../infra/push-subscription.store.js";

@Injectable()
export class PushService {
  private readonly log = new Logger(PushService.name);
  private readonly ready: boolean;

  constructor(
    private readonly config: ConfigService<AppEnv, true>,
    private readonly store: PushSubscriptionStore,
  ) {
    const publicKey = this.config.get("VAPID_PUBLIC_KEY", { infer: true });
    const privateKey = this.config.get("VAPID_PRIVATE_KEY", { infer: true });
    const subject = this.config.get("VAPID_SUBJECT", { infer: true });
    if (publicKey && privateKey) {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      this.ready = true;
    } else {
      this.ready = false;
      this.log.warn("VAPID keys empty; Web Push subscribe and send disabled");
    }
  }

  isConfigured(): boolean {
    return this.ready;
  }

  publicKeyOrThrow(): string {
    const key = this.config.get("VAPID_PUBLIC_KEY", { infer: true });
    if (!this.ready || !key) {
      throw new ServiceUnavailableException({
        code: "push_vapid_unconfigured",
        message: "Web Push is not configured",
      });
    }
    return key;
  }

  async subscribe(input: { userId: string; endpoint: string; keys: PushKeys }) {
    this.publicKeyOrThrow();
    if (!input.endpoint.startsWith("https://")) {
      throw new BadRequestException({
        code: "push_invalid_endpoint",
        message: "endpoint must be https",
      });
    }
    if (!input.keys.p256dh?.trim() || !input.keys.auth?.trim()) {
      throw new BadRequestException({
        code: "push_invalid_keys",
        message: "keys.p256dh and keys.auth required",
      });
    }
    const row = await this.store.upsert({
      userId: input.userId,
      endpoint: input.endpoint,
      keys: {
        p256dh: input.keys.p256dh.trim(),
        auth: input.keys.auth.trim(),
      },
    });
    return { id: row.id, endpoint: row.endpoint };
  }

  async unsubscribe(input: {
    userId: string;
    endpoint?: string;
  }): Promise<{ revoked: number }> {
    if (input.endpoint) {
      const revoked = await this.store.revokeEndpoint(input.userId, input.endpoint);
      return { revoked };
    }
    const revoked = await this.store.revokeAllForUser(input.userId);
    return { revoked };
  }

  async revokeAllForUser(userId: string): Promise<number> {
    return this.store.revokeAllForUser(userId);
  }

  async listActive(userId: string) {
    return this.store.listActiveForUser(userId);
  }

  async sendToUser(input: {
    userId: string;
    title: string;
    body: string;
    url?: string;
  }): Promise<{ sent: number; failed: number; revoked: number }> {
    if (!this.ready) {
      return { sent: 0, failed: 0, revoked: 0 };
    }
    const subs = await this.store.listActiveForUser(input.userId);
    if (subs.length === 0) {
      return { sent: 0, failed: 0, revoked: 0 };
    }
    const payload = JSON.stringify({
      title: input.title,
      body: input.body,
      url: input.url ?? "/",
    });
    let sent = 0;
    let failed = 0;
    let revoked = 0;
    for (const sub of subs) {
      const keys = sub.keys as PushKeys;
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: keys.p256dh, auth: keys.auth },
          },
          payload,
          { TTL: 60 * 60 },
        );
        sent += 1;
      } catch (error) {
        const status =
          error && typeof error === "object" && "statusCode" in error
            ? Number((error as { statusCode?: number }).statusCode)
            : 0;
        if (status === 404 || status === 410) {
          await this.store.revokeEndpoint(input.userId, sub.endpoint);
          revoked += 1;
        } else {
          failed += 1;
          this.log.warn(
            `push send failed user=${input.userId}: ${
              error instanceof Error ? error.message : "unknown"
            }`,
          );
        }
      }
    }
    return { sent, failed, revoked };
  }
}
