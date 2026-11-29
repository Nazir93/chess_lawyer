/** Format half-points like the ref: 22½ */
export function formatHalfPoints(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n);
  const whole = Math.floor(abs);
  const frac = abs - whole;
  if (Math.abs(frac - 0.5) < 1e-9) {
    return `${sign}${whole === 0 ? "" : String(whole)}½`;
  }
  if (frac === 0) return `${sign}${whole}`;
  return `${sign}${abs}`;
}

export function formatColorScore(whitePoints: number, blackPoints: number): string {
  return `${formatHalfPoints(whitePoints)} : ${formatHalfPoints(blackPoints)}`;
}
