import { Injectable, NotFoundException } from "@nestjs/common";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { FilesService } from "../../files/index.js";
import { VenueStore } from "../infra/venue.store.js";

@Injectable()
export class VenuesService {
  constructor(
    private readonly store: VenueStore,
    private readonly files: FilesService,
    private readonly audit: AuditWriter,
  ) {}

  async create(
    input: {
      name: string;
      address: string;
      metro?: string | null;
      mapUrl?: string | null;
      coverFileId?: string | null;
    },
    actorId: string,
  ) {
    if (input.coverFileId) {
      await this.files.assertVenueFile(input.coverFileId);
    }
    const row = await this.store.insert({
      name: input.name,
      address: input.address,
      metro: input.metro ?? null,
      mapUrl: input.mapUrl ?? null,
      coverFileId: input.coverFileId ?? null,
      createdBy: actorId,
    });
    await this.audit.write({
      actorId,
      action: AuditActions.VENUE_CREATE,
      entityType: "venues",
      entityId: row.id,
      metadata: {},
    });
    return toDetail(row);
  }

  async listAdmin(includeArchived: boolean) {
    const rows = await this.store.list({ includeArchived });
    return { items: rows.map(toDetail) };
  }

  async listMember() {
    const rows = await this.store.list({ includeArchived: false });
    return { items: rows.map(toDetail) };
  }

  async getAdmin(id: string) {
    const row = await this.store.findById(id);
    if (!row) {
      throw new NotFoundException({
        code: "venue_not_found",
        message: "Venue not found",
      });
    }
    return toDetail(row);
  }

  async update(
    id: string,
    input: {
      name?: string;
      address?: string;
      metro?: string | null;
      mapUrl?: string | null;
      coverFileId?: string | null;
    },
    actorId: string,
  ) {
    if (input.coverFileId) {
      await this.files.assertVenueFile(input.coverFileId);
    }
    const row = await this.store.update(id, input);
    if (!row) {
      throw new NotFoundException({
        code: "venue_not_found",
        message: "Venue not found",
      });
    }
    await this.audit.write({
      actorId,
      action: AuditActions.VENUE_UPDATE,
      entityType: "venues",
      entityId: id,
      metadata: {},
    });
    return toDetail(row);
  }

  async archive(id: string, actorId: string) {
    const row = await this.store.archive(id);
    if (!row) {
      throw new NotFoundException({
        code: "venue_not_found",
        message: "Venue not found or already archived",
      });
    }
    await this.audit.write({
      actorId,
      action: AuditActions.VENUE_ARCHIVE,
      entityType: "venues",
      entityId: id,
      metadata: {},
    });
    return toDetail(row);
  }
}

function toDetail(row: {
  id: string;
  name: string;
  address: string;
  metro: string | null;
  mapUrl: string | null;
  coverFileId: string | null;
  archivedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    metro: row.metro,
    mapUrl: row.mapUrl,
    coverFileId: row.coverFileId,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
