import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { InvitesService } from "../../invites/index.js";
import { MembershipService } from "../../membership/index.js";
import { ConsentsService, ProfileSeedService } from "../../profiles/index.js";
import {
  decideTransition,
  isOpenStatus,
  type ApplicationStatus,
} from "../domain/application-status.js";
import {
  assertMessage,
  assertReason,
  mergeCandidateData,
  validateCandidateDataComplete,
  type CandidateDataPatch,
} from "../domain/candidate-data.js";
import {
  ApplicationStore,
  type ApplicationRecord,
  type MessageRecord,
  type OutboxTopic,
} from "../infra/application.store.js";

function isUniqueViolation(error: unknown): boolean {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  if (code === "23505") return true;
  const cause =
    error && typeof error === "object" && "cause" in error
      ? (error as { cause: unknown }).cause
      : null;
  return Boolean(
    cause &&
    typeof cause === "object" &&
    "code" in cause &&
    String((cause as { code: unknown }).code) === "23505",
  );
}

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly store: ApplicationStore,
    private readonly invites: InvitesService,
    private readonly consents: ConsentsService,
    private readonly membership: MembershipService,
    private readonly profiles: ProfileSeedService,
    private readonly audit: AuditWriter,
  ) {}

  async create(input: { userId: string; principalBase: string }) {
    // Order matters (AC-1): open app → 409 even when principal is already candidate.
    const latest = await this.store.findLatestByUser(input.userId);
    if (latest && isOpenStatus(latest.status as ApplicationStatus)) {
      throw new ConflictException({
        code: "application_already_open",
        message: "An open application already exists",
      });
    }
    if (latest?.status === "approved") {
      throw new ForbiddenException({
        code: "application_forbidden",
        message: "Approved application is awaiting membership",
      });
    }
    if (input.principalBase !== "visitor") {
      throw new ForbiddenException({
        code: "application_forbidden",
        message: "Cannot open an application in the current status",
      });
    }

    const usedInviteIds = new Set(await this.store.listInviteIdsForUser(input.userId));
    const redemptions = await this.invites.listRedemptionsForUser(input.userId);
    const unused = redemptions.find((r) => !usedInviteIds.has(r.inviteId));
    if (!unused) {
      throw new ForbiddenException({
        code: "application_invite_required",
        message: "A fresh invite redemption is required",
      });
    }

    try {
      const row = await this.store.insertDraft(
        { userId: input.userId, inviteId: unused.inviteId },
        async (tx, inserted) => {
          await this.audit.write(
            {
              actorId: input.userId,
              action: AuditActions.APPLICATION_CREATE,
              entityType: "applications",
              entityId: inserted.id,
              metadata: { inviteId: inserted.inviteId },
            },
            tx,
          );
        },
      );
      return this.toDetail(row, []);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: "application_already_open",
          message: "An open application already exists",
        });
      }
      throw error;
    }
  }

  async getMine(userId: string) {
    const row = await this.store.findLatestByUser(userId);
    if (!row) {
      throw new NotFoundException({
        code: "application_not_found",
        message: "No application",
      });
    }
    const messages = await this.store.listMessages(row.id);
    return this.toDetail(row, messages, { hideAuthorId: true });
  }

  async patchMine(userId: string, patch: CandidateDataPatch) {
    const row = await this.requireOwnOpenForWrite(userId);
    if (row.status !== "draft" && row.status !== "needs_info") {
      throw new ConflictException({
        code: "application_invalid_transition",
        message: "Cannot edit in the current status",
      });
    }
    const current =
      row.candidateData && typeof row.candidateData === "object"
        ? (row.candidateData as Record<string, unknown>)
        : {};
    const merged = mergeCandidateData(current, patch);
    const updated = await this.store.updateCandidateData(
      row.id,
      merged,
      async (tx, next) => {
        await this.audit.write(
          {
            actorId: userId,
            action: AuditActions.APPLICATION_UPDATE,
            entityType: "applications",
            entityId: next.id,
          },
          tx,
        );
      },
    );
    if (!updated) {
      throw new ConflictException({
        code: "application_invalid_transition",
        message: "Cannot edit in the current status",
      });
    }
    const messages = await this.store.listMessages(updated.id);
    return this.toDetail(updated, messages, { hideAuthorId: true });
  }

  async submitMine(userId: string) {
    const row = await this.requireOwnOpenForWrite(userId);
    const decision = decideTransition({
      from: row.status as ApplicationStatus,
      action: "submit",
      actor: "candidate",
    });
    if (!decision.ok) {
      throw new ConflictException({
        code: decision.code,
        message: "Invalid status transition",
      });
    }
    const complete = validateCandidateDataComplete(row.candidateData);
    if (!complete.ok) {
      throw new UnprocessableEntityException({
        code: complete.code,
        message: "Application fields are incomplete",
        errors: complete.errors,
      });
    }
    const consentsOk = await this.consents.hasCurrentConsents(userId);
    if (!consentsOk) {
      throw new UnprocessableEntityException({
        code: "consent_required",
        message: "Current privacy and membership consents are required",
      });
    }

    const fromStatuses: ApplicationStatus[] =
      row.status === "draft" ? ["draft"] : ["needs_info"];
    // Do not rewrite candidateData from a stale snapshot (PATCH may have landed).
    const updated = await this.store.transition({
      id: row.id,
      fromStatuses,
      to: "submitted",
      patch: {
        submittedAt: new Date(),
      },
      outbox: {
        topic: "application.submitted",
        payload: {
          applicationId: row.id,
          userId,
          status: "submitted",
        },
      },
      after: async (tx, next) => {
        await this.audit.write(
          {
            actorId: userId,
            action: AuditActions.APPLICATION_SUBMIT,
            entityType: "applications",
            entityId: next.id,
          },
          tx,
        );
      },
    });
    if (!updated) {
      throw new ConflictException({
        code: "application_invalid_transition",
        message: "Invalid status transition",
      });
    }
    const messages = await this.store.listMessages(updated.id);
    return this.toDetail(updated, messages, { hideAuthorId: true });
  }

  async withdrawMine(userId: string) {
    const row = await this.requireOwnOpenForWrite(userId);
    const decision = decideTransition({
      from: row.status as ApplicationStatus,
      action: "withdraw",
      actor: "candidate",
    });
    if (!decision.ok) {
      throw new ConflictException({
        code: decision.code,
        message: "Invalid status transition",
      });
    }
    const updated = await this.store.transition({
      id: row.id,
      fromStatuses: ["draft", "submitted", "needs_info"],
      to: "withdrawn",
      outbox: {
        topic: "application.withdrawn",
        payload: {
          applicationId: row.id,
          userId,
          status: "withdrawn",
        },
      },
      after: async (tx, next) => {
        await this.audit.write(
          {
            actorId: userId,
            action: AuditActions.APPLICATION_WITHDRAW,
            entityType: "applications",
            entityId: next.id,
          },
          tx,
        );
      },
    });
    if (!updated) {
      throw new ConflictException({
        code: "application_invalid_transition",
        message: "Invalid status transition",
      });
    }
    const messages = await this.store.listMessages(updated.id);
    return this.toDetail(updated, messages, { hideAuthorId: true });
  }

  async listAdmin(input: {
    status?: ApplicationStatus;
    cursor?: string;
    limit?: number;
  }) {
    const limit = Math.min(Math.max(input.limit ?? 20, 1), 50);
    let cursorSubmittedAt: Date | null | undefined;
    let cursorId: string | undefined;
    if (input.cursor) {
      const parts = input.cursor.split("|");
      const ts = parts[0];
      const id = parts[1];
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!ts || !id || !uuidRe.test(id)) {
        throw new UnprocessableEntityException({
          code: "validation_error",
          message: "Invalid cursor",
        });
      }
      if (ts === "null") {
        cursorSubmittedAt = null;
      } else {
        const parsed = new Date(ts);
        if (Number.isNaN(parsed.getTime())) {
          throw new UnprocessableEntityException({
            code: "validation_error",
            message: "Invalid cursor",
          });
        }
        cursorSubmittedAt = parsed;
      }
      cursorId = id;
    }
    const rows = await this.store.listAdmin({
      status: input.status,
      limit: limit + 1,
      cursorSubmittedAt,
      cursorId,
    });
    const page = rows.slice(0, limit);
    const items = page.map((r) => {
      const data =
        r.candidateData && typeof r.candidateData === "object"
          ? (r.candidateData as Record<string, unknown>)
          : {};
      return {
        id: r.id,
        status: r.status,
        fullName: typeof data.fullName === "string" ? data.fullName : "",
        submittedAt: r.submittedAt?.toISOString() ?? null,
        updatedAt: r.updatedAt.toISOString(),
      };
    });
    const last = page[page.length - 1];
    const hasMore = rows.length > limit;
    return {
      items,
      nextCursor:
        hasMore && last
          ? `${last.submittedAt?.toISOString() ?? "null"}|${last.id}`
          : null,
    };
  }

  async getAdmin(id: string) {
    const row = await this.store.findById(id);
    if (!row || row.status === "draft") {
      throw new NotFoundException({
        code: "application_not_found",
        message: "Application not found",
      });
    }
    const messages = await this.store.listMessages(row.id);
    return this.toDetail(row, messages, { hideAuthorId: false });
  }

  async needsInfo(input: { id: string; actorId: string; message: string }) {
    const body = assertMessage(input.message);
    if (!body) {
      throw new UnprocessableEntityException({
        code: "validation_error",
        message: "Message is required",
      });
    }
    const row = await this.requireReviewable(input.id, input.actorId);
    const updated = await this.store.transition({
      id: row.id,
      fromStatuses: ["submitted", "needs_info"],
      to: "needs_info",
      message: { authorId: input.actorId, body },
      outbox: {
        topic: "application.needs_info",
        payload: {
          applicationId: row.id,
          userId: row.userId,
          status: "needs_info",
        },
      },
      after: async (tx, next) => {
        await this.audit.write(
          {
            actorId: input.actorId,
            action: AuditActions.APPLICATION_NEEDS_INFO,
            entityType: "applications",
            entityId: next.id,
          },
          tx,
        );
      },
    });
    if (!updated) {
      throw new ConflictException({
        code: "application_invalid_transition",
        message: "Invalid status transition",
      });
    }
    const messages = await this.store.listMessages(updated.id);
    return this.toDetail(updated, messages, { hideAuthorId: false });
  }

  async decide(input: {
    id: string;
    actorId: string;
    action: "approve" | "reject";
    reason: string;
  }) {
    const reason = assertReason(input.reason);
    if (!reason) {
      throw new UnprocessableEntityException({
        code: "validation_error",
        message: "Reason is required",
      });
    }
    const row = await this.requireReviewable(input.id, input.actorId);
    const decision = decideTransition({
      from: row.status as ApplicationStatus,
      action: input.action,
      actor: "admin",
    });
    if (!decision.ok) {
      throw new ConflictException({
        code: decision.code,
        message: "Invalid status transition",
      });
    }
    const topic: OutboxTopic =
      input.action === "approve" ? "application.approved" : "application.rejected";
    const auditAction =
      input.action === "approve"
        ? AuditActions.APPLICATION_APPROVE
        : AuditActions.APPLICATION_REJECT;
    const updated = await this.store.transition({
      id: row.id,
      fromStatuses: ["submitted", "needs_info"],
      to: decision.next,
      patch: {
        reviewerId: input.actorId,
        decisionReason: reason,
        decidedAt: new Date(),
      },
      outbox: {
        topic,
        payload: {
          applicationId: row.id,
          userId: row.userId,
          status: decision.next,
          reason,
        },
      },
      after: async (tx, next) => {
        if (input.action === "approve") {
          await this.membership.grantOnApprove({
            userId: next.userId,
            applicationId: next.id,
            actorId: input.actorId,
            tx,
          });
          const candidateData = (next.candidateData ?? {}) as Record<string, unknown>;
          const fullName =
            typeof candidateData.fullName === "string" ? candidateData.fullName : "";
          await this.profiles.ensureMemberProfile({
            userId: next.userId,
            displayName: fullName,
            about: typeof candidateData.about === "string" ? candidateData.about : null,
            profession:
              typeof candidateData.professionalCategory === "string"
                ? candidateData.professionalCategory
                : null,
            tx,
          });
        }
        await this.audit.write(
          {
            actorId: input.actorId,
            action: auditAction,
            entityType: "applications",
            entityId: next.id,
            metadata: { reason, status: decision.next },
          },
          tx,
        );
      },
    });
    if (!updated) {
      throw new ConflictException({
        code: "application_invalid_transition",
        message: "Invalid status transition",
      });
    }
    const messages = await this.store.listMessages(updated.id);
    return this.toDetail(updated, messages, { hideAuthorId: false });
  }

  private async requireOwnOpenForWrite(userId: string) {
    const row = await this.store.findLatestByUser(userId);
    if (!row || row.userId !== userId) {
      throw new NotFoundException({
        code: "application_not_found",
        message: "No application",
      });
    }
    if (!isOpenStatus(row.status as ApplicationStatus)) {
      throw new ConflictException({
        code: "application_invalid_transition",
        message: "Application is closed",
      });
    }
    return row;
  }

  private async requireReviewable(id: string, actorId: string) {
    const row = await this.store.findById(id);
    if (!row) {
      throw new NotFoundException({
        code: "application_not_found",
        message: "Application not found",
      });
    }
    if (row.userId === actorId) {
      throw new ForbiddenException({
        code: "application_self_review",
        message: "Cannot review own application",
      });
    }
    return row;
  }

  private toDetail(
    row: ApplicationRecord,
    messages: MessageRecord[],
    opts: { hideAuthorId?: boolean } = {},
  ) {
    return {
      id: row.id,
      status: row.status,
      candidateData: row.candidateData ?? {},
      decisionReason: row.decisionReason,
      submittedAt: row.submittedAt?.toISOString() ?? null,
      decidedAt: row.decidedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      messages: messages.map((m) => ({
        id: m.id,
        body: m.body,
        createdAt: m.createdAt.toISOString(),
        authorRole: "admin" as const,
        ...(opts.hideAuthorId ? {} : { authorId: m.authorId }),
      })),
    };
  }

  async countInReview(): Promise<number> {
    return this.store.countInReview();
  }

  async listStaleSubmitted(now: Date, days: number, limit: number) {
    const olderThan = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const [rows, total] = await Promise.all([
      this.store.listStaleSubmitted({ olderThan, limit }),
      this.store.countStaleSubmitted(olderThan),
    ]);
    return {
      total,
      items: rows.map((r) => {
        const data =
          r.candidateData && typeof r.candidateData === "object"
            ? (r.candidateData as Record<string, unknown>)
            : {};
        return {
          id: r.id,
          title: typeof data.fullName === "string" ? data.fullName : r.id,
          createdAt: r.submittedAt!.toISOString(),
        };
      }),
    };
  }
}
