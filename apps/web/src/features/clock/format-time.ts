/** Display remaining time: ceil to whole seconds; tenths under 10s; h:mm:ss if ≥1h. */
export function formatClockMs(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped > 0 && clamped < 10_000) {
    const tenths = Math.ceil(clamped / 100) / 10;
    const whole = Math.floor(tenths);
    const frac = Math.round((tenths - whole) * 10);
    return `${whole}.${frac}`;
  }
  const totalSec = clamped === 0 ? 0 : Math.ceil(clamped / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}
