import type { GameResultCode } from "./result-validation.js";

const RESULT_MAP: Record<string, GameResultCode> = {
  white_win: "white_win",
  "1-0": "white_win",
  black_win: "black_win",
  "0-1": "black_win",
  draw: "draw",
  "1/2-1/2": "draw",
  "0.5-0.5": "draw",
  forfeit_white: "forfeit_white",
  forfeit_black: "forfeit_black",
  bye: "bye",
};

export type CsvGameRow = {
  roundNo: number | null;
  boardNo: number | null;
  whiteNumber: string | null;
  blackNumber: string | null;
  result: GameResultCode;
};

export function parseResultsCsv(text: string): {
  rows: CsvGameRow[];
  errors: Array<{ code: string; message: string; index?: number }>;
} {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) {
    return {
      rows: [],
      errors: [{ code: "csv_empty", message: "CSV is empty" }],
    };
  }
  const header = lines[0]!.toLowerCase();
  const hasHeader = header.includes("round") && header.includes("result");
  const dataLines = hasHeader ? lines.slice(1) : lines;
  const rows: CsvGameRow[] = [];
  const errors: Array<{ code: string; message: string; index?: number }> = [];

  dataLines.forEach((line, index) => {
    const parts = line.split(",").map((p) => p.trim());
    if (parts.length < 5) {
      errors.push({
        code: "csv_columns",
        message: "Expected round,board,white,black,result",
        index,
      });
      return;
    }
    const [roundRaw, boardRaw, whiteRaw, blackRaw, resultRaw] = parts;
    const resultKey = (resultRaw ?? "").toLowerCase();
    const result = RESULT_MAP[resultKey];
    if (!result) {
      errors.push({
        code: "csv_result",
        message: `Unknown result ${resultRaw}`,
        index,
      });
      return;
    }
    const roundNo =
      !roundRaw || roundRaw === "-" || roundRaw.toLowerCase() === "null"
        ? null
        : Number(roundRaw);
    if (roundNo != null && !Number.isFinite(roundNo)) {
      errors.push({
        code: "csv_round",
        message: "Invalid round",
        index,
      });
      return;
    }
    const boardNo =
      !boardRaw || boardRaw === "-"
        ? null
        : Number.isFinite(Number(boardRaw))
          ? Number(boardRaw)
          : null;
    rows.push({
      roundNo,
      boardNo,
      whiteNumber: whiteRaw && whiteRaw !== "-" ? whiteRaw : null,
      blackNumber: blackRaw && blackRaw !== "-" ? blackRaw : null,
      result,
    });
  });

  return { rows, errors };
}
