import {
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnprocessableEntityException,
} from "@nestjs/common";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import {
  DEFAULT_TEMPLATES,
  extractPlaceholders,
  renderTemplate,
} from "../domain/default-templates.js";
import { MessageTemplateStore } from "../infra/message-template.store.js";

@Injectable()
export class MessageTemplatesService implements OnModuleInit {
  constructor(
    private readonly store: MessageTemplateStore,
    private readonly audit: AuditWriter,
  ) {}

  async onModuleInit(): Promise<void> {
    const defaults = Object.entries(DEFAULT_TEMPLATES).map(([key, meta]) => ({
      key,
      body: meta.defaultBody,
    }));
    await this.store.seedDefaults(defaults);
  }

  async list() {
    const rows = await this.store.listAll();
    const byKey = new Map(rows.map((r) => [r.key, r]));
    return {
      items: Object.entries(DEFAULT_TEMPLATES).map(([key, meta]) => {
        const row = byKey.get(key);
        return {
          key,
          body: row?.body ?? meta.defaultBody,
          defaultBody: meta.defaultBody,
          allowedPlaceholders: meta.allowedPlaceholders,
          wired: meta.wired,
          updatedAt: row?.updatedAt.toISOString() ?? null,
        };
      }),
    };
  }

  async patch(key: string, body: string, actorId: string) {
    const meta = DEFAULT_TEMPLATES[key];
    if (!meta || !meta.editable) {
      throw new NotFoundException({
        code: "template_not_found",
        message: "Template not found",
      });
    }
    const used = extractPlaceholders(body);
    const unknown = used.filter((p) => !meta.allowedPlaceholders.includes(p));
    if (unknown.length > 0) {
      throw new UnprocessableEntityException({
        code: "template_unknown_placeholder",
        message: `Unknown placeholders: ${unknown.join(", ")}`,
      });
    }
    const existing = await this.store.findByKey(key);
    const oldLen = (existing?.body ?? meta.defaultBody).length;
    const row = await this.store.upsertBody({
      key,
      body,
      updatedBy: actorId,
      afterWrite: async (tx) => {
        await this.audit.write(
          {
            actorId,
            action: AuditActions.MESSAGE_TEMPLATE_UPDATE,
            entityType: "message_templates",
            entityId: key,
            metadata: { oldLength: oldLen, newLength: body.length },
          },
          tx,
        );
      },
    });
    return {
      key: row.key,
      body: row.body,
      defaultBody: meta.defaultBody,
      allowedPlaceholders: meta.allowedPlaceholders,
      wired: meta.wired,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /** Always read DB so api/worker stay consistent (spec 0029 / review blocker). */
  async resolveBody(key: string): Promise<string> {
    const row = await this.store.findByKey(key);
    if (row?.body) return row.body;
    return DEFAULT_TEMPLATES[key]?.defaultBody ?? "";
  }

  async render(
    key: string,
    vars: Record<string, string | null | undefined>,
  ): Promise<string> {
    const meta = DEFAULT_TEMPLATES[key];
    const body = await this.resolveBody(key);
    if (!meta) return body;
    return renderTemplate(body, vars, meta.allowedPlaceholders);
  }
}
