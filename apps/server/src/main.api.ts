import "reflect-metadata";
import { ConsoleLogger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { type NestNodeApplication, NodeAdapter } from "@nestjs/platform-node";
import { DrainService, LOG_REDACT_PATHS } from "./infra/observability/index.js";
import "./modules/auth/auth-types.js";
import { AppApiModule } from "./app.api.module.js";

/** Base64 of a 10 MiB image is ~13.3 MiB; leave headroom for JSON wrapper. */
const JSON_BODY_LIMIT = "15mb";

async function bootstrap() {
  const app = await NestFactory.create<NestNodeApplication>(
    AppApiModule,
    new NodeAdapter(),
    {
      logger: new ConsoleLogger({
        json: true,
        logLevels: ["log", "warn", "error", "fatal"],
        redact: [...LOG_REDACT_PATHS],
      }),
    },
  );

  // Default Node/Express parser is 100kb — avatar/cover base64 hits 413 otherwise.
  app.useBodyParser("json", { limit: JSON_BODY_LIMIT });
  app.useBodyParser("urlencoded", { limit: JSON_BODY_LIMIT });

  // Assumed 1 hop behind Caddy (spec 0005). Express-style adapters honor this;
  // ThrottlerModule.getTracker also reads X-Forwarded-For.
  const instance = app.getHttpAdapter().getInstance() as {
    set?: (key: string, value: unknown) => void;
  };
  instance.set?.("trust proxy", 1);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, "0.0.0.0");

  // Drain BEFORE Nest onModuleDestroy closes the DB pool (spec 0031 AC-3).
  const drain = app.get(DrainService);
  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.error(JSON.stringify({ level: "log", message: `shutdown ${signal}` }));
    drain.beginDrain();
    await new Promise((r) => setTimeout(r, 5_000));
    await app.close();
    process.exit(0);
  };
  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
