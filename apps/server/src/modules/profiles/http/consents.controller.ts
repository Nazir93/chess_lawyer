import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Post,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { and, eq, isNull } from "drizzle-orm";
import { AcceptConsentBodySchema } from "@lcc/contracts";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { privacyDocuments } from "../../../db/schema/content.js";
import { consents } from "../../../db/schema/profiles.js";
import { newId } from "../../../db/uuid.js";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { ConsentsService } from "../application/consents.service.js";

@Controller("v1/me")
export class ConsentsController {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly audit: AuditWriter,
    private readonly consentsService: ConsentsService,
  ) {}

  @Get("consents")
  @Can(MatrixPolicy, "welcome")
  async list(@CurrentUser() user: AuthUser) {
    const rows = await this.db
      .select()
      .from(consents)
      .where(and(eq(consents.userId, user.id), isNull(consents.revokedAt)));
    return rows.map((r) => ({
      document: r.document,
      version: r.version,
      acceptedAt: r.acceptedAt.toISOString(),
    }));
  }

  @Get("consent-versions")
  @Can(MatrixPolicy, "welcome")
  async currentVersions() {
    return this.consentsService.getCurrentVersions();
  }

  @Post("consents")
  @Can(MatrixPolicy, "welcome")
  async accept(@CurrentUser() user: AuthUser, @Body() raw: unknown) {
    const body = AcceptConsentBodySchema.parse(raw);
    if (body.document === "lead_consent") {
      throw new ForbiddenException({
        code: "consent_anonymous_only",
        message: "lead_consent is recorded on leads, not on consents",
      });
    }

    const published = await this.db
      .select()
      .from(privacyDocuments)
      .where(
        and(
          eq(privacyDocuments.document, body.document),
          eq(privacyDocuments.version, body.version),
        ),
      )
      .limit(1);
    if (!published[0]) {
      throw new NotFoundException({
        code: "consent_version_unknown",
        message: "Unknown privacy document version",
      });
    }

    const existing = await this.db
      .select()
      .from(consents)
      .where(
        and(
          eq(consents.userId, user.id),
          eq(consents.document, body.document),
          eq(consents.version, body.version),
        ),
      )
      .limit(1);
    if (existing[0]) {
      return {
        document: existing[0].document,
        version: existing[0].version,
        acceptedAt: existing[0].acceptedAt.toISOString(),
      };
    }

    const newer = await this.db
      .select()
      .from(consents)
      .where(
        and(
          eq(consents.userId, user.id),
          eq(consents.document, body.document),
          isNull(consents.revokedAt),
        ),
      );
    if (
      newer.some(
        (row) =>
          row.version.localeCompare(body.version, undefined, {
            numeric: true,
          }) > 0,
      )
    ) {
      throw new ConflictException({
        code: "consent_stale_version",
        message: "A newer consent version is already accepted",
      });
    }

    const id = newId();
    const acceptedAt = new Date();
    await this.db.transaction(async (tx) => {
      await tx.insert(consents).values({
        id,
        userId: user.id,
        document: body.document,
        version: body.version,
        acceptedAt,
      });
      await this.audit.write(
        {
          actorId: user.id,
          action: AuditActions.CONSENT_ACCEPT,
          entityType: "consent",
          entityId: id,
          metadata: { document: body.document, version: body.version },
        },
        tx,
      );
    });
    return {
      document: body.document,
      version: body.version,
      acceptedAt: acceptedAt.toISOString(),
    };
  }
}
