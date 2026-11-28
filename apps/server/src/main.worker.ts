import "reflect-metadata";
import { ConsoleLogger, Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { LOG_REDACT_PATHS } from "./infra/observability/index.js";
import { AppWorkerModule } from "./app.worker.module.js";

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppWorkerModule, {
    logger: new ConsoleLogger({
      json: true,
      logLevels: ["log", "warn", "error", "fatal"],
      redact: [...LOG_REDACT_PATHS],
    }),
  });

  app.enableShutdownHooks();
  Logger.log("Worker role started (queue handlers land in later features)", "Worker");

  // Keep the event loop alive until SIGTERM. Queue processors land in later features.
  const heartbeat = setInterval(() => undefined, 60_000);
  await new Promise<void>((resolve) => {
    const stop = async () => {
      clearInterval(heartbeat);
      await app.close();
      resolve();
    };
    process.once("SIGTERM", () => {
      void stop();
    });
    process.once("SIGINT", () => {
      void stop();
    });
  });
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
