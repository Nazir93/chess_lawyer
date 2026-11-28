/** Default title Assumed: «{venueName}, {localDate}» in Europe/Moscow. */
export function defaultEventTitle(venueName: string, startAt: Date): string {
  const date = new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(startAt);
  return `${venueName}, ${date}`;
}

export function defaultCutoffAt(
  startAt: Date,
  defaultCutoffHoursBeforeStart: number,
): Date {
  const ms = defaultCutoffHoursBeforeStart * 60 * 60 * 1000;
  return new Date(startAt.getTime() - ms);
}
