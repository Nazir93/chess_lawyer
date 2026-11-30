import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PublicLeadBody } from "@lcc/contracts";
import type { AppEnv } from "../../../env.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { InvitesService } from "../../invites/index.js";
import { SettingsService } from "../../settings/index.js";
import { contactHashFor } from "../domain/contact.js";
import { canTransition, type LeadStatus } from "../domain/lead-status.js";
import { CaptchaClient } from "../infra/captcha.client.js";
import { LeadRateStore } from "../infra/lead-rate.store.js";
import { LeadStore, type LeadRecord } from "../infra/lead.store.js";

@Injectable()
export class LeadsService {
  constructor(
    private readonly store: LeadStore,
    private readonly rates: LeadRateStore,
    private readonly captcha: CaptchaClient,
    private readonly settings: SettingsService,
    private readonly invites: InvitesService,
    private readonly audit: AuditWriter,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  async submitPublic(input: {
    body: PublicLeadBody;
    ip: string;
    origin: string | undefined;
    bypassHeader: string | undefined;
  }): Promise<{ ok: true }> {
    if (!this.config.get("LEADS_PUBLIC_ENABLED", { infer: true })) {
      throw new ServiceUnavailableException({
        code: "leads_disabled",
        message: "Public leads are disabled",
      });
    }

    const allowedOrigin = this.config
      .get("PUBLIC_SITE_ORIGIN", { infer: true })
      .replace(/\/$/, "");
    const origin = (input.origin ?? "").replace(/\/$/, "");
    if (!origin || origin !== allowedOrigin) {
      throw new BadRequestException({
        code: "origin_forbidden",
        message: "Origin not allowed",
      });
    }

    if (input.body.website !== undefined && input.body.website !== "") {
      throw new BadRequestException({
        code: "lead_rejected",
        message: "Rejected",
      });
    }

    const currentVersion = await this.store.latestLeadConsentVersion();
    if (!currentVersion || input.body.consentVersion !== currentVersion) {
      throw new BadRequestException({
        code: "consent_version_mismatch",
        message: "Consent version mismatch",
      });
    }

    const captchaOk = await this.captcha.verify({
      token: input.body.captchaToken,
      bypassHeader: input.bypassHeader,
      ip: input.ip,
    });
    if (!captchaOk) {
      throw new BadRequestException({
        code: "captcha_failed",
        message: "Captcha failed",
      });
    }

    const hash = contactHashFor(input.body.contactKind, input.body.contactValue);
    const br16 = (await this.settings.getBusinessRule("BR16")) as {
      maxPerIpPerHour: number;
      maxPerContactPerDay: number;
    };
    const existing = await this.store.findByContactHash(hash);

    // Upsert of an existing contact must keep the same opaque 202 response and
    // does not consume the per-contact daily quota again (BR16 + AC-3).
    const { blocked } = await this.rates.consume({
      ip: input.ip,
      contactHash: hash,
      maxPerIpPerHour: br16.maxPerIpPerHour,
      maxPerContactPerDay: br16.maxPerContactPerDay,
      skipContactQuota: Boolean(existing),
    });
    if (blocked) {
      throw new HttpException(
        { code: "lead_rate_limited", message: "Too many lead submissions" },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (existing) {
      await this.store.upsertByHash({
        existing,
        name: input.body.name,
        contactKind: input.body.contactKind,
        contactValue: input.body.contactValue.trim(),
        practiceArea: input.body.practiceArea?.trim() || null,
        chessLevel: input.body.chessLevel ?? null,
        comment: input.body.comment?.trim() || null,
        consentVersion: input.body.consentVersion,
        utm: input.body.utm ?? {},
      });
      return { ok: true };
    }

    const created = await this.store.insertNew({
      name: input.body.name,
      contactKind: input.body.contactKind,
      contactValue: input.body.contactValue.trim(),
      contactHash: hash,
      practiceArea: input.body.practiceArea?.trim() || null,
      chessLevel: input.body.chessLevel ?? null,
      comment: input.body.comment?.trim() || null,
      consentVersion: input.body.consentVersion,
      utm: input.body.utm ?? {},
    });

    await this.audit.write({
      actorId: null,
      action: AuditActions.LEAD_CREATE,
      entityType: "leads",
      entityId: created.id,
      metadata: { source: "site_form" },
    });

    return { ok: true };
  }

  async listAdmin(input: { status?: LeadStatus; cursor?: string }) {
    const { items, nextCursor } = await this.store.list(input);
    return {
      items: items.map(toListItem),
      nextCursor,
    };
  }

  async getAdmin(id: string) {
    const row = await this.store.findById(id);
    if (!row) {
      throw new NotFoundException({
        code: "lead_not_found",
        message: "Lead not found",
      });
    }
    return toDetail(row);
  }

  async patchAdmin(
    id: string,
    input: { status?: LeadStatus; adminNote?: string | null },
    actorId: string,
  ) {
    const row = await this.store.findById(id);
    if (!row) {
      throw new NotFoundException({
        code: "lead_not_found",
        message: "Lead not found",
      });
    }
    if (input.status && !canTransition(row.status, input.status)) {
      throw new BadRequestException({
        code: "lead_invalid_transition",
        message: `Cannot transition ${row.status} → ${input.status}`,
      });
    }
    const updated = await this.store.updateStatus({
      id,
      status: input.status,
      adminNote: input.adminNote,
    });
    await this.audit.write({
      actorId,
      action: AuditActions.LEAD_STATUS,
      entityType: "leads",
      entityId: id,
      metadata: {
        from: row.status,
        to: input.status ?? row.status,
      },
    });
    return toDetail(updated!);
  }

  async issueInvite(id: string, actorId: string) {
    const row = await this.store.findById(id);
    if (!row) {
      throw new NotFoundException({
        code: "lead_not_found",
        message: "Lead not found",
      });
    }
    if (row.inviteId && row.status === "invited") {
      throw new ConflictException({
        code: "lead_already_invited",
        message: "Lead already has an invite",
      });
    }
    if (!canTransition(row.status, "invited") && row.status !== "invited") {
      throw new BadRequestException({
        code: "lead_invalid_transition",
        message: `Cannot invite from ${row.status}`,
      });
    }

    const invite = await this.invites.issue({
      kind: "named",
      intendedFor: row.name,
      actorId,
    });

    const updated = await this.store.updateStatus({
      id,
      status: "invited",
      inviteId: invite.id,
    });

    await this.audit.write({
      actorId,
      action: AuditActions.LEAD_INVITE,
      entityType: "leads",
      entityId: id,
      metadata: { inviteId: invite.id },
    });

    return { lead: toDetail(updated!), invite };
  }

  async onInviteRedeemed(inviteId: string): Promise<number> {
    const n = await this.store.deleteByInviteId(inviteId);
    if (n > 0) {
      await this.audit.write({
        actorId: null,
        action: AuditActions.LEAD_PURGE,
        entityType: "leads",
        entityId: inviteId,
        metadata: { reason: "invite_redeemed", count: n },
      });
    }
    return n;
  }

  async purgeExpired(): Promise<number> {
    const br15 = (await this.settings.getBusinessRule("BR15")) as {
      retainDays: number;
    };
    const cutoff = new Date(Date.now() - br15.retainDays * 24 * 60 * 60 * 1000);
    const n = await this.store.purgeOlderThan(cutoff);
    if (n > 0) {
      await this.audit.write({
        actorId: null,
        action: AuditActions.LEAD_PURGE,
        entityType: "leads",
        entityId: "batch",
        metadata: { reason: "br15", count: n, cutoff: cutoff.toISOString() },
      });
    }
    return n;
  }

  async countNew(): Promise<number> {
    return this.store.countByStatus("new");
  }

  async listNewForDashboard(limit: number) {
    const [items, total] = await Promise.all([
      this.store.listNewOldest(limit),
      this.store.countByStatus("new"),
    ]);
    return {
      total,
      items: items.map((r) => ({
        id: r.id,
        title: r.name,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }
}

function toListItem(row: LeadRecord) {
  return {
    id: row.id,
    name: row.name,
    contactKind: row.contactKind,
    contactValue: row.contactValue,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    statusChangedAt: row.statusChangedAt.toISOString(),
  };
}

function toDetail(row: LeadRecord) {
  return {
    id: row.id,
    name: row.name,
    contactKind: row.contactKind,
    contactValue: row.contactValue,
    practiceArea: row.practiceArea,
    chessLevel: row.chessLevel,
    comment: row.comment,
    consentVersion: row.consentVersion,
    source: row.source,
    utm: (row.utm ?? {}) as Record<string, unknown>,
    status: row.status,
    adminNote: row.adminNote,
    inviteId: row.inviteId,
    createdAt: row.createdAt.toISOString(),
    statusChangedAt: row.statusChangedAt.toISOString(),
  };
}
