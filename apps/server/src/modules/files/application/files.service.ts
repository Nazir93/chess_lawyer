import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import sharp from "sharp";
import type { AppEnv } from "../../../env.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { assertUploadConstraints, finalStorageKey } from "../domain/image-rules.js";
import { FileStore } from "../infra/file.store.js";
import { ObjectStorageService } from "../infra/object-storage.js";

@Injectable()
export class FilesService {
  constructor(
    private readonly store: FileStore,
    private readonly storage: ObjectStorageService,
    private readonly audit: AuditWriter,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  async upload(input: {
    actorId: string;
    kind: "avatar" | "venue";
    mime: string;
    contentBase64: string;
  }) {
    let buffer: Buffer;
    try {
      buffer = Buffer.from(input.contentBase64, "base64");
    } catch {
      throw new BadRequestException({
        code: "file_invalid",
        message: "Invalid base64",
      });
    }

    const check = assertUploadConstraints({
      mime: input.mime,
      sizeBytes: buffer.byteLength,
    });
    if (!check.ok) {
      throw new BadRequestException({
        code: check.code,
        message: "Invalid file",
      });
    }

    const processed = await sharp(buffer)
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();

    const row = await this.store.insert({
      ownerId: input.actorId,
      kind: input.kind,
      storageKey: "pending",
      mime: "image/webp",
      sizeBytes: processed.byteLength,
    });
    const finalKey = finalStorageKey(input.kind, row.id);
    await this.storage.put(finalKey, processed, "image/webp");
    const updated = await this.store.updateStorage(row.id, {
      storageKey: finalKey,
      mime: "image/webp",
      sizeBytes: processed.byteLength,
    });

    await this.audit.write({
      actorId: input.actorId,
      action: AuditActions.FILE_UPLOAD,
      entityType: "files",
      entityId: row.id,
      metadata: { kind: input.kind, bytes: processed.byteLength },
    });

    const final = updated ?? row;
    return {
      id: final.id,
      kind: final.kind,
      mime: final.mime,
      sizeBytes: final.sizeBytes,
      createdAt: final.createdAt.toISOString(),
    };
  }

  async signedUrl(_input: { fileId: string; actorId: string }) {
    const row = await this.store.findById(_input.fileId);
    if (!row || row.deletedAt) {
      throw new NotFoundException({
        code: "file_not_found",
        message: "File not found",
      });
    }
    const ttl = this.config.get("FILES_SIGNED_URL_TTL_SEC", { infer: true });
    if (this.storage.isLocal()) {
      return {
        url: `/v1/files/${row.id}/content`,
        expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
      };
    }
    const url = await this.storage.signedGetUrl(row.storageKey, ttl);
    return {
      url,
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    };
  }

  async readContent(fileId: string): Promise<{ mime: string; body: Buffer }> {
    const row = await this.store.findById(fileId);
    if (!row || row.deletedAt) {
      throw new NotFoundException({
        code: "file_not_found",
        message: "File not found",
      });
    }
    const body = await this.storage.get(row.storageKey);
    return { mime: row.mime, body };
  }

  async softDelete(fileId: string, actorId: string) {
    const row = await this.store.findById(fileId);
    if (!row || row.deletedAt) {
      throw new NotFoundException({
        code: "file_not_found",
        message: "File not found",
      });
    }
    await this.store.softDelete(fileId);
    await this.audit.write({
      actorId,
      action: AuditActions.FILE_DELETE,
      entityType: "files",
      entityId: fileId,
      metadata: {},
    });
  }

  async assertVenueFile(fileId: string): Promise<void> {
    const row = await this.store.findById(fileId);
    if (!row || row.deletedAt || row.kind !== "venue") {
      throw new UnprocessableEntityException({
        code: "file_invalid_cover",
        message: "Cover must be an active venue file",
      });
    }
  }
}
