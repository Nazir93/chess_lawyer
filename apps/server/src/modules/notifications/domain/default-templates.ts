export type TemplateMeta = {
  defaultBody: string;
  allowedPlaceholders: string[];
  editable: boolean;
  wired: boolean;
};

/** Single source of truth for fallback + startup seed (spec 0029). */
export const DEFAULT_TEMPLATES: Record<string, TemplateMeta> = {
  "application.submitted": {
    defaultBody: "Заявка принята к рассмотрению. Мы сообщим о решении в этом чате.",
    allowedPlaceholders: [],
    editable: true,
    wired: false,
  },
  "application.needs_info": {
    defaultBody: "По заявке нужны уточнения. Откройте приложение и дополните форму.",
    allowedPlaceholders: [],
    editable: true,
    wired: false,
  },
  "application.approved": {
    defaultBody: "Заявка одобрена. Откройте приложение — членский доступ уже доступен.",
    allowedPlaceholders: ["reason"],
    editable: true,
    wired: false,
  },
  "application.rejected": {
    defaultBody: "По заявке принято решение. Подробности в приложении.",
    allowedPlaceholders: ["reason"],
    editable: true,
    wired: false,
  },
  "registration.created": {
    defaultBody: "Вы записаны: {{title}}. Откройте приложение для деталей.",
    allowedPlaceholders: ["title"],
    editable: true,
    wired: false,
  },
  "registration.cancelled": {
    defaultBody: "Запись отменена: {{title}}.",
    allowedPlaceholders: ["title"],
    editable: true,
    wired: false,
  },
  "registration.waitlisted": {
    defaultBody: "Вы в листе ожидания: {{title}}. Сообщим, если появится место.",
    allowedPlaceholders: ["title"],
    editable: true,
    wired: false,
  },
  "seat_offer.created": {
    defaultBody:
      "Вам предложили место: {{title}}. Откройте приложение, чтобы принять или отказаться.",
    allowedPlaceholders: ["title"],
    editable: true,
    wired: false,
  },
  "event.cancelled": {
    defaultBody: "Мероприятие отменено: {{title}}.{{reason}}",
    allowedPlaceholders: [
      "title",
      "venue",
      "address",
      "startAt",
      "format",
      "timeControl",
      "reason",
    ],
    editable: true,
    wired: false,
  },
  "event.updated": {
    defaultBody: "Изменения по мероприятию «{{title}}». Подробности в приложении.",
    allowedPlaceholders: [
      "title",
      "venue",
      "address",
      "startAt",
      "format",
      "timeControl",
      "registerUrl",
    ],
    editable: true,
    wired: false,
  },
  "event.reminder.24h": {
    defaultBody: "Напоминание: завтра «{{title}}». Откройте приложение.",
    allowedPlaceholders: ["title", "startAt", "venue", "address"],
    editable: true,
    wired: false,
  },
  "event.reminder.2h": {
    defaultBody: "Напоминание: через ~2 часа «{{title}}».",
    allowedPlaceholders: ["title", "startAt", "venue", "address"],
    editable: true,
    wired: false,
  },
  "membership.suspended": {
    defaultBody: "Статус членства изменён. Подробности в приложении.",
    allowedPlaceholders: [],
    editable: true,
    wired: false,
  },
  "membership.terminated": {
    defaultBody: "Статус членства изменён. Подробности в приложении.",
    allowedPlaceholders: [],
    editable: true,
    wired: false,
  },
  "membership.restored": {
    defaultBody: "Членство восстановлено. Откройте приложение.",
    allowedPlaceholders: [],
    editable: true,
    wired: false,
  },
  "club.announcement": {
    defaultBody: "{{title}}\n\n{{body}}",
    allowedPlaceholders: ["title", "body"],
    editable: true,
    wired: true,
  },
  "broadcast.manual": {
    defaultBody: "{{title}}\n\n{{body}}",
    allowedPlaceholders: ["title", "body"],
    editable: true,
    wired: true,
  },
  "event.announce": {
    defaultBody:
      "{{title}}\n{{venue}}, {{address}}\n{{startAt}}\n{{format}}, {{timeControl}}\nЗапись: {{registerUrl}}",
    allowedPlaceholders: [
      "title",
      "venue",
      "address",
      "startAt",
      "format",
      "timeControl",
      "registerUrl",
    ],
    editable: true,
    wired: false,
  },
};

export function renderTemplate(
  body: string,
  vars: Record<string, string | null | undefined>,
  allowed: string[],
): string {
  return body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (full, name: string) => {
    if (!allowed.includes(name)) return full;
    const value = vars[name];
    if (value == null) return "";
    return value;
  });
}

export function extractPlaceholders(body: string): string[] {
  const found = new Set<string>();
  for (const m of body.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)) {
    found.add(m[1]!);
  }
  return [...found];
}
