export type InboxLink =
  | { kind: "application" }
  | { kind: "event"; eventId: string }
  | { kind: "announcement"; announcementId: string }
  | null;

export function linkFromPayload(
  template: string,
  payload: Record<string, unknown>,
): InboxLink {
  const link = payload.link as
    { kind?: string; eventId?: string; announcementId?: string } | undefined;
  if (link?.kind === "application") return { kind: "application" };
  if (link?.kind === "event" && typeof link.eventId === "string") {
    return { kind: "event", eventId: link.eventId };
  }
  if (link?.kind === "announcement" && typeof link.announcementId === "string") {
    return { kind: "announcement", announcementId: link.announcementId };
  }
  if (template.startsWith("application.")) return { kind: "application" };
  const announcementId =
    typeof payload.announcementId === "string" ? payload.announcementId : undefined;
  if (
    announcementId &&
    (template === "club.announcement" || template === "broadcast.manual")
  ) {
    return { kind: "announcement", announcementId };
  }
  const eventId = typeof payload.eventId === "string" ? payload.eventId : undefined;
  if (
    eventId &&
    (template.startsWith("event.") ||
      template.startsWith("registration.") ||
      template.startsWith("seat_offer."))
  ) {
    return { kind: "event", eventId };
  }
  return null;
}

export function inboxCopy(
  template: string,
  payload: Record<string, unknown>,
): {
  title: string;
  body: string;
} {
  const text =
    typeof payload.text === "string" && payload.text.trim()
      ? payload.text.trim()
      : null;
  switch (template) {
    case "application.submitted":
      return {
        title: "Заявка принята",
        body: text ?? "Заявка принята к рассмотрению.",
      };
    case "application.needs_info":
      return {
        title: "Нужно уточнение",
        body: text ?? "Откройте форму заявки в приложении.",
      };
    case "application.approved":
      return {
        title: "Заявка одобрена",
        body: text ?? "Откройте главную клуба.",
      };
    case "application.rejected":
      return {
        title: "Решение по заявке",
        body: text ?? "Подробности в приложении.",
      };
    case "registration.created":
      return { title: "Запись подтверждена", body: text ?? "Вы записаны." };
    case "registration.cancelled":
      return { title: "Запись отменена", body: text ?? "Запись отменена." };
    case "registration.waitlisted":
      return {
        title: "Лист ожидания",
        body: text ?? "Вы в листе ожидания.",
      };
    case "seat_offer.created":
      return {
        title: "Предложено место",
        body: text ?? "Откройте мероприятие, чтобы ответить.",
      };
    case "event.cancelled":
      return { title: "Мероприятие отменено", body: text ?? "Мероприятие отменено." };
    case "event.updated":
      return {
        title: "Мероприятие изменено",
        body: text ?? "Проверьте детали в календаре.",
      };
    case "event.announce":
      return {
        title: "Анонс мероприятия",
        body: text ?? "Новый анонс в календаре клуба.",
      };
    case "event.reminder.24h":
      return {
        title: "Напоминание",
        body: text ?? "Мероприятие завтра.",
      };
    case "event.reminder.2h":
      return {
        title: "Напоминание",
        body: text ?? "Мероприятие через ~2 часа.",
      };
    case "club.announcement":
      return {
        title: "Объявление клуба",
        body: text ?? "Новое объявление.",
      };
    case "broadcast.manual":
      return {
        title: "Сообщение клуба",
        body: text ?? "Сообщение от администрации.",
      };
    default:
      return {
        title: "Уведомление клуба",
        body: text ?? "Откройте приложение.",
      };
  }
}
