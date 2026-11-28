import { createReadStream, createWriteStream, existsSync, mkdirSync } from "node:fs";
import { unlink, writeFile, readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";

export type ObjectStorage = {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  signedGetUrl(key: string, ttlSec: number): Promise<string>;
};

@Injectable()
export class ObjectStorageService implements ObjectStorage {
  private readonly mode: "s3" | "local";
  private readonly localDir: string;
  private readonly s3: S3Client | null;
  private readonly bucket: string;
  private readonly endpoint: string;

  constructor(config: ConfigService<AppEnv, true>) {
    this.localDir = path.resolve(config.get("FILES_LOCAL_DIR", { infer: true }));
    this.bucket = config.get("S3_BUCKET_FILES", { infer: true });
    this.endpoint = config.get("S3_ENDPOINT", { infer: true });
    const accessKey = config.get("S3_ACCESS_KEY", { infer: true });
    const secretKey = config.get("S3_SECRET_KEY", { infer: true });
    if (this.endpoint && accessKey && secretKey) {
      this.mode = "s3";
      this.s3 = new S3Client({
        region: config.get("S3_REGION", { infer: true }),
        endpoint: this.endpoint,
        forcePathStyle: config.get("S3_FORCE_PATH_STYLE", { infer: true }),
        credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
      });
    } else {
      this.mode = "local";
      this.s3 = null;
      if (!existsSync(this.localDir)) {
        mkdirSync(this.localDir, { recursive: true });
      }
    }
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    if (this.mode === "local") {
      const full = path.join(this.localDir, key);
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(full, body);
      return;
    }
    await this.s3!.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  async get(key: string): Promise<Buffer> {
    if (this.mode === "local") {
      return readFile(path.join(this.localDir, key));
    }
    const out = await this.s3!.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    const bytes = await out.Body?.transformToByteArray();
    if (!bytes) throw new Error(`Empty object ${key}`);
    return Buffer.from(bytes);
  }

  async delete(key: string): Promise<void> {
    if (this.mode === "local") {
      const full = path.join(this.localDir, key);
      if (existsSync(full)) await unlink(full);
      return;
    }
    await this.s3!.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async signedGetUrl(key: string, ttlSec: number): Promise<string> {
    if (this.mode === "local") {
      // Local signed URL is a data route token; callers use GET /v1/files/:id/content in local.
      const expires = Date.now() + ttlSec * 1000;
      return `local://${key}?exp=${expires}`;
    }
    return getSignedUrl(
      this.s3!,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: ttlSec },
    );
  }

  /** Stream helper for local put from readable (unused in base64 path). */
  async putStream(key: string, stream: Readable): Promise<void> {
    const full = path.join(this.localDir, key);
    await mkdir(path.dirname(full), { recursive: true });
    await pipeline(stream, createWriteStream(full));
  }

  openReadStream(key: string): Readable {
    return createReadStream(path.join(this.localDir, key));
  }

  isLocal(): boolean {
    return this.mode === "local";
  }
}
