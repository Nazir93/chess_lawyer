export type EventNotifyTopic =
  | "registration.created"
  | "registration.cancelled"
  | "registration.waitlisted"
  | "seat_offer.created"
  | "event.cancelled"
  | "event.updated"
  | "event.reminder";

export function isOptionalEventTemplate(template: string): boolean {
  return template === "event.reminder.24h" || template === "event.reminder.2h";
}

export function shouldSendBot(input: {
  template: string;
  eventRemindersPref: boolean;
}): boolean {
  if (!isOptionalEventTemplate(input.template)) return true;
  return input.eventRemindersPref;
}

export function reminderTemplate(hoursBefore: number): string {
  if (hoursBefore <= 2) return "event.reminder.2h";
  return "event.reminder.24h";
}

/** Inclusive window around target: [target - skew, target + skew]. */
export function isInReminderWindow(input: {
  startAt: Date;
  now: Date;
  hoursBefore: number;
  skewMinutes: number;
}): boolean {
  const targetMs = input.startAt.getTime() - input.hoursBefore * 3600_000;
  const skewMs = input.skewMinutes * 60_000;
  const t = input.now.getTime();
  return t >= targetMs - skewMs && t <= targetMs + skewMs;
}

export function eventNotifyText(input: {
  topic: EventNotifyTopic;
  hoursBefore?: number;
  eventTitle: string;
  startAtIso?: string;
}): string {
  const title = input.eventTitle.trim() || "мероприятие";
  switch (input.topic) {
    case "registration.created":
      return `Вы записаны: ${title}. Откройте приложение для деталей.`;
    case "registration.cancelled":
      return `Запись отменена: ${title}.`;
    case "registration.waitlisted":
      return `Вы в листе ожидания: ${title}. Сообщим, если появится место.`;
    case "seat_offer.created":
      return `Вам предложили место: ${title}. Откройте приложение, чтобы принять или отказаться.`;
    case "event.cancelled":
      return `Мероприятие отменено: ${title}.`;
    case "event.updated":
      return input.startAtIso
        ? `Изменения по мероприятию «${title}». Новое время: ${input.startAtIso}. Подробности в приложении.`
        : `Изменения по мероприятию «${title}». Откройте приложение.`;
    case "event.reminder":
      return input.hoursBefore != null && input.hoursBefore <= 2
        ? `Напоминание: через ~2 часа «${title}».`
        : `Напоминание: завтра «${title}». Откройте приложение.`;
    default:
      return `Обновление: ${title}. Откройте приложение.`;
  }
}

export function templateForEventTopic(
  topic: EventNotifyTopic,
  hoursBefore?: number,
): string {
  if (topic === "event.reminder") {
    return reminderTemplate(hoursBefore ?? 24);
  }
  return topic;
}
