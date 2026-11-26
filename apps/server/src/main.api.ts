import "reflect-metadata";
import { ConsoleLogger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { NodeAdapter } from "@nestjs/platform-node";
import "./modules/auth/auth-types.js";
import { AppApiModule } from "./app.api.module.js";

async function bootstrap() {
  const app = await NestFactory.create(AppApiModule, new NodeAdapter(), {
    logger: new ConsoleLogger({
      json: true,
      logLevels: ["log", "warn", "error", "fatal"],
    }),
  });

  app.enableShutdownHooks();

  // Assumed 1 hop behind Caddy (spec 0005). Express-style adapters honor this;
  // ThrottlerModule.getTracker also reads X-Forwarded-For.
  const instance = app.getHttpAdapter().getInstance() as {
    set?: (key: string, value: unknown) => void;
  };
  instance.set?.("trust proxy", 1);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, "0.0.0.0");
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
