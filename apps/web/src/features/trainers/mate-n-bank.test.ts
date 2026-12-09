import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { sideFromFen } from "./fen.js";
import { MATE_N_BANK } from "./mate-n-bank.js";

function applyUci(game: Chess, uci: string) {
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci[4] as "q" | "r" | "b" | "n" | undefined;
  const moved = game.move({ from, to, promotion });
  expect(moved, `illegal ${uci} in ${game.fen()}`).toBeTruthy();
}

describe("MATE_N_BANK (spec 0059)", () => {
  it("has at least three mate-in-2 puzzles", () => {
    expect(MATE_N_BANK.length).toBeGreaterThanOrEqual(3);
    for (const p of MATE_N_BANK) {
      expect(p.mateIn).toBe(2);
      expect(p.steps.length).toBe(p.mateIn);
    }
  });

  it("starts without mate in 1 and ends in mate on the main line", () => {
    for (const puzzle of MATE_N_BANK) {
      const start = new Chess(puzzle.steps[0]!.fen);
      expect(start.isCheckmate()).toBe(false);
      for (const m of start.moves({ verbose: true })) {
        const probe = new Chess(puzzle.steps[0]!.fen);
        probe.move(m);
        expect(
          probe.isCheckmate(),
          `${puzzle.id} has mate in 1 via ${m.from}${m.to}`,
        ).toBe(false);
      }

      const line = new Chess(puzzle.steps[0]!.fen);
      for (let i = 0; i < puzzle.steps.length; i += 1) {
        const step = puzzle.steps[i]!;
        expect(sideFromFen(step.fen)).toBe(step.sideToMove);
        expect(line.fen()).toBe(step.fen);
        applyUci(line, step.solutionUci);
        if (i < puzzle.steps.length - 1) {
          // Opponent reply is whatever lands on the next step FEN.
          const next = puzzle.steps[i + 1]!;
          const replies = line.moves({ verbose: true });
          const reply = replies.find((r) => {
            const g = new Chess(line.fen());
            g.move(r);
            return g.fen() === next.fen;
          });
          expect(reply, `${puzzle.id} missing reply into step ${i + 1}`).toBeTruthy();
          line.move(reply!);
          expect(line.fen()).toBe(next.fen);
        }
      }
      expect(line.isCheckmate(), `${puzzle.id} final not mate`).toBe(true);
    }
  });
});
