import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { files } from "../../../db/schema/files.js";
import { newId } from "../../../db/uuid.js";

export type FileRecord = typeof files.$inferSelect;

@Injectable()
export class FileStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async insert(input: {
    ownerId: string;
    kind: "avatar" | "venue";
    storageKey: string;
    mime: string;
    sizeBytes: number;
  }): Promise<FileRecord> {
    const id = newId();
    const [row] = await this.db
      .insert(files)
      .values({
        id,
        ownerId: input.ownerId,
        kind: input.kind,
        storageKey: input.storageKey,
        mime: input.mime,
        sizeBytes: input.sizeBytes,
      })
      .returning();
    return row!;
  }

  async findById(id: string): Promise<FileRecord | null> {
    const rows = await this.db.select().from(files).where(eq(files.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async updateStorage(
    id: string,
    input: { storageKey: string; mime: string; sizeBytes: number },
  ): Promise<FileRecord | null> {
    const [row] = await this.db
      .update(files)
      .set({
        storageKey: input.storageKey,
        mime: input.mime,
        sizeBytes: input.sizeBytes,
      })
      .where(eq(files.id, id))
      .returning();
    return row ?? null;
  }

  async softDelete(id: string): Promise<FileRecord | null> {
    const [row] = await this.db
      .update(files)
      .set({ deletedAt: new Date() })
      .where(eq(files.id, id))
      .returning();
    return row ?? null;
  }
}
