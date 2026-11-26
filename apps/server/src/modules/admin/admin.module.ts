import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuthModule } from "../auth/index.js";
import { AdminSessionController } from "./http/session.controller.js";

@Module({
  imports: [AuthModule, AccessModule],
  controllers: [AdminSessionController],
})
export class AdminModule {}
