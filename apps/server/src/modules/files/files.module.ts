import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { FilesService } from "./application/files.service.js";
import { FilesController } from "./http/files.controller.js";
import { FileStore } from "./infra/file.store.js";
import { ObjectStorageService } from "./infra/object-storage.js";

@Module({
  imports: [AccessModule, AuditModule],
  controllers: [FilesController],
  providers: [FileStore, ObjectStorageService, FilesService],
  exports: [FilesService],
})
export class FilesModule {}
