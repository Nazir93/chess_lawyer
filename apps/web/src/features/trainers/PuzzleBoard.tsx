import { useMemo, useState } from "react";
import {
  parseFenBoard,
  pieceColor,
  pieceGlyph,
  squareToAlgebraic,
  type BoardSquare,
  type PieceChar,
} from "./fen.js";
import type { SideToMove } from "./types.js";

type Props = {
  fen: string;
  sideToMove: SideToMove;
  disabled?: boolean;
  ariaLabel: string;
  onMove: (uci: string) => void;
};

function displayRows(
  board: BoardSquare[][],
  sideToMove: SideToMove,
): { rankFromTop: number; squares: BoardSquare[] }[] {
  const rows = board.map((squares, rankFromTop) => ({ rankFromTop, squares }));
  if (sideToMove === "b") {
    return rows
      .slice()
      .reverse()
      .map((row) => ({
        rankFromTop: row.rankFromTop,
        squares: row.squares.slice().reverse(),
      }));
  }
  return rows;
}

export function PuzzleBoard({
  fen,
  sideToMove,
  disabled = false,
  ariaLabel,
  onMove,
}: Props) {
  const board = useMemo(() => parseFenBoard(fen), [fen]);
  const [selected, setSelected] = useState<string | null>(null);
  const rows = displayRows(board, sideToMove);

  const clear = () => setSelected(null);

  const onSquare = (file: number, rankFromTop: number, piece: BoardSquare) => {
    if (disabled) return;
    const alg = squareToAlgebraic(file, rankFromTop);
    if (!selected) {
      if (!piece || pieceColor(piece as PieceChar) !== sideToMove) return;
      setSelected(alg);
      return;
    }
    if (selected === alg) {
      clear();
      return;
    }
    const destPiece = board[rankFromTop]?.[file] ?? null;
    if (destPiece && pieceColor(destPiece) === sideToMove) {
      setSelected(alg);
      return;
    }
    let uci = `${selected}${alg}`;
    const from = selected;
    const fromCoords = {
      file: "abcdefgh".indexOf(from[0] ?? ""),
      rankFromTop: 8 - Number(from[1]),
    };
    const moving = board[fromCoords.rankFromTop]?.[fromCoords.file] ?? null;
    const isPawn = moving === "P" || moving === "p";
    const promoRank = sideToMove === "w" ? 8 : 1;
    if (isPawn && Number(alg[1]) === promoRank) {
      uci = `${uci}q`;
    }
    clear();
    onMove(uci);
  };

  return (
    <div
      className={`sprint-board${sideToMove === "b" ? " sprint-board--black" : ""}`}
      role="grid"
      aria-label={ariaLabel}
    >
      {rows.map((row) =>
        row.squares.map((piece, displayFile) => {
          const file = sideToMove === "b" ? 7 - displayFile : displayFile;
          const rankFromTop = row.rankFromTop;
          const alg = squareToAlgebraic(file, rankFromTop);
          const dark = (file + rankFromTop) % 2 === 1;
          const isSelected = selected === alg;
          return (
            <button
              key={alg}
              type="button"
              role="gridcell"
              className={[
                "sprint-square",
                dark ? "sprint-square--dark" : "sprint-square--light",
                isSelected ? "is-selected" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              disabled={disabled}
              onClick={() => onSquare(file, rankFromTop, piece)}
              aria-label={alg}
            >
              {piece ? (
                <span
                  className={`sprint-piece sprint-piece--${pieceColor(piece)}`}
                  aria-hidden
                >
                  {pieceGlyph(piece)}
                </span>
              ) : null}
            </button>
          );
        }),
      )}
    </div>
  );
}
