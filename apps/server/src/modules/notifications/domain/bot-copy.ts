export type BotPrincipalBase =
  "anonymous" | "blocked" | "restricted_visitor" | "visitor" | "candidate" | "member";

export type ApplicationStatusLabel =
  "draft" | "submitted" | "needs_info" | "approved" | "rejected" | "withdrawn" | null;

/** Pure copy for bot replies (Russian; mirrors i18n intent for server-side send). */
export function startMessage(input: {
  base: BotPrincipalBase;
  applicationStatus: ApplicationStatusLabel;
}): { text: string; withAppButton: boolean } {
  switch (input.base) {
    case "member":
      return {
        // Assumed closed-club voice (ref 02 composition); not Vibe open-city copy.
        text: "В Lawyer Chess Club мы собираемся, чтобы играть в шахматы и знакомиться. Откройте ближайшее мероприятие в приложении.",
        withAppButton: true,
      };
    case "candidate": {
      const status =
        input.applicationStatus === "submitted"
          ? "на рассмотрении"
          : input.applicationStatus === "needs_info"
            ? "нужно уточнение — откройте форму в приложении"
            : input.applicationStatus === "approved"
              ? "одобрена — откройте приложение"
              : input.applicationStatus === "rejected"
                ? "есть решение — откройте приложение"
                : "в работе";
      return {
        text: `Ваша заявка: ${status}. Подробности и сообщения администрации — в приложении.`,
        withAppButton: true,
      };
    }
    case "restricted_visitor":
    case "blocked":
      return {
        text: "Доступ ограничен. Обратитесь к администрации клуба.",
        withAppButton: false,
      };
    case "visitor":
    case "anonymous":
    default:
      return {
        text: "Lawyer Chess Club — закрытый клуб. Вступление по приглашению.\n\nНажмите синюю кнопку «Открыть приложение» ниже в этом сообщении (не меню сверху).",
        withAppButton: true,
      };
  }
}

/** Caption-style card for nearest upcoming event (ref 02). No fee line (Q06). */
export function startEventCard(input: {
  title: string;
  whenLabel: string;
  regulation: string | null;
}): string {
  const lines = [input.title.trim(), `📅 ${input.whenLabel}`];
  if (input.regulation?.trim()) {
    lines.push(`🎯 ${input.regulation.trim()}`);
  }
  return lines.join("\n");
}

export function helpMessage(): string {
  return "Команды: /start — статус и вход в приложение, /help — эта справка. Уведомления о заявке приходят сюда автоматически.";
}

export function applicationNotifyText(topic: string, reason?: string | null): string {
  switch (topic) {
    case "application.submitted":
      return "Заявка принята к рассмотрению. Мы сообщим о решении в этом чате.";
    case "application.needs_info":
      return "По заявке нужны уточнения. Откройте приложение и дополните форму.";
    case "application.approved":
      return reason
        ? `Заявка одобрена. ${trimReason(reason)} Откройте приложение — членский доступ уже доступен.`
        : "Заявка одобрена. Откройте приложение — членский доступ уже доступен.";
    case "application.rejected":
      return reason
        ? `По заявке принято решение. ${trimReason(reason)} Подробности в приложении.`
        : "По заявке принято решение. Подробности в приложении.";
    default:
      return "Обновление по заявке. Откройте приложение.";
  }
}

function trimReason(reason: string): string {
  const t = reason.trim().slice(0, 280);
  return t ? `Комментарий: ${t}` : "";
}

export function templateForTopic(topic: string): string {
  switch (topic) {
    case "application.submitted":
      return "application.submitted";
    case "application.needs_info":
      return "application.needs_info";
    case "application.approved":
      return "application.approved";
    case "application.rejected":
      return "application.rejected";
    default:
      return "application.update";
  }
}
