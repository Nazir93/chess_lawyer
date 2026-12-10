export type PieceChar =
  "p" | "n" | "b" | "r" | "q" | "k" | "P" | "N" | "B" | "R" | "Q" | "K";

export type BoardSquare = PieceChar | null;

const FILES = "abcdefgh";

/** Parse FEN piece placement into rank 8→1 rows of 8 files a→h. */
export function parseFenBoard(fen: string): BoardSquare[][] {
  const placement = fen.trim().split(/\s+/)[0] ?? "";
  const ranks = placement.split("/");
  if (ranks.length !== 8) {
    throw new Error(`Invalid FEN placement: ${placement}`);
  }
  return ranks.map((rank) => {
    const row: BoardSquare[] = [];
    for (const ch of rank) {
      if (ch >= "1" && ch <= "8") {
        const n = Number(ch);
        for (let i = 0; i < n; i += 1) row.push(null);
      } else if ("pnbrqkPNBRQK".includes(ch)) {
        row.push(ch as PieceChar);
      } else {
        throw new Error(`Invalid FEN char: ${ch}`);
      }
    }
    if (row.length !== 8) {
      throw new Error(`Invalid FEN rank length: ${rank}`);
    }
    return row;
  });
}

export function sideFromFen(fen: string): "w" | "b" {
  const side = fen.trim().split(/\s+/)[1];
  return side === "b" ? "b" : "w";
}

export function squareToAlgebraic(file: number, rankFromTop: number): string {
  const rank = 8 - rankFromTop;
  return `${FILES[file]}${rank}`;
}

export function algebraicToCoords(sq: string): { file: number; rankFromTop: number } {
  const file = FILES.indexOf(sq[0] ?? "");
  const rank = Number(sq[1]);
  if (file < 0 || rank < 1 || rank > 8) {
    throw new Error(`Invalid square: ${sq}`);
  }
  return { file, rankFromTop: 8 - rank };
}

export function pieceColor(piece: PieceChar): "w" | "b" {
  return piece === piece.toUpperCase() ? "w" : "b";
}

/** Filled glyphs for both colors; paint via CSS (outlined white glyphs wash out). */
const UNICODE: Record<PieceChar, string> = {
  K: "♚",
  Q: "♛",
  R: "♜",
  B: "♝",
  N: "♞",
  P: "♟",
  k: "♚",
  q: "♛",
  r: "♜",
  b: "♝",
  n: "♞",
  p: "♟",
};

export function pieceGlyph(piece: PieceChar): string {
  return UNICODE[piece];
}
