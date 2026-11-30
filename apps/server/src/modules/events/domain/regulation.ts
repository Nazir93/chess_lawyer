export type TournamentBits = {
  system: string;
  timeControl: string;
  rounds: number;
};

const SYSTEM_LABELS: Record<string, string> = {
  swiss: "швейцарка",
  round_robin: "круговая",
  free_play: "свободная игра",
};

/** One-line regulation for S09 (Assumed format in spec 0014). */
export function regulationLine(
  type: string,
  tournament: TournamentBits | null,
): string {
  if (type === "tournament" && tournament) {
    const system = SYSTEM_LABELS[tournament.system] ?? tournament.system;
    return `${system}, ${tournament.rounds} тур., ${tournament.timeControl}`;
  }
  if (type === "club_night") return "клубный вечер";
  if (type === "lecture") return "лекция";
  return "мероприятие";
}
