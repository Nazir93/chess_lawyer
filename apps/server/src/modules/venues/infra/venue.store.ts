import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, isNull } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { venues } from "../../../db/schema/venues.js";
import { newId } from "../../../db/uuid.js";

export type VenueRecord = typeof venues.$inferSelect;

@Injectable()
export class VenueStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async insert(input: {
    name: string;
    address: string;
    metro: string | null;
    mapUrl: string | null;
    coverFileId: string | null;
    createdBy: string;
  }): Promise<VenueRecord> {
    const [row] = await this.db
      .insert(venues)
      .values({
        id: newId(),
        name: input.name,
        address: input.address,
        metro: input.metro,
        mapUrl: input.mapUrl,
        coverFileId: input.coverFileId,
        createdBy: input.createdBy,
      })
      .returning();
    return row!;
  }

  async findById(id: string): Promise<VenueRecord | null> {
    const rows = await this.db.select().from(venues).where(eq(venues.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async list(input: { includeArchived?: boolean }): Promise<VenueRecord[]> {
    if (input.includeArchived) {
      return this.db.select().from(venues).orderBy(desc(venues.createdAt));
    }
    return this.db
      .select()
      .from(venues)
      .where(isNull(venues.archivedAt))
      .orderBy(desc(venues.createdAt));
  }

  async update(
    id: string,
    patch: {
      name?: string;
      address?: string;
      metro?: string | null;
      mapUrl?: string | null;
      coverFileId?: string | null;
    },
  ): Promise<VenueRecord | null> {
    const [row] = await this.db
      .update(venues)
      .set(patch)
      .where(eq(venues.id, id))
      .returning();
    return row ?? null;
  }

  async archive(id: string): Promise<VenueRecord | null> {
    const [row] = await this.db
      .update(venues)
      .set({ archivedAt: new Date() })
      .where(and(eq(venues.id, id), isNull(venues.archivedAt)))
      .returning();
    return row ?? null;
  }
}
