import { Global, MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { DrainService } from "./drain.service.js";
import { RequestIdMiddleware } from "./request-id.middleware.js";

@Global()
@Module({
  providers: [DrainService, RequestIdMiddleware],
  exports: [DrainService],
})
export class ObservabilityModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes("*");
  }
}
