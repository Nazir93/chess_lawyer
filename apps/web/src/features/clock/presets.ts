export type NamedClockPresetId = "1+0" | "3+2" | "5+3" | "10+0" | "15+10";
export type ClockPresetId = NamedClockPresetId | "custom";

export type ClockPreset = {
  id: NamedClockPresetId;
  baseMs: number;
  incrementMs: number;
  label: string;
};

export type ClockControl = {
  baseMs: number;
  incrementMs: number;
};

const MIN = 60_000;

/** Assumed clamps (spec 0063). */
export const CUSTOM_BASE_MIN_MIN = 1;
export const CUSTOM_BASE_MIN_MAX = 180;
export const CUSTOM_INC_SEC_MIN = 0;
export const CUSTOM_INC_SEC_MAX = 60;

export const CLOCK_PRESETS: readonly ClockPreset[] = [
  { id: "1+0", baseMs: 1 * MIN, incrementMs: 0, label: "1'+0\"" },
  { id: "3+2", baseMs: 3 * MIN, incrementMs: 2_000, label: "3'+2\"" },
  { id: "5+3", baseMs: 5 * MIN, incrementMs: 3_000, label: "5'+3\"" },
  { id: "10+0", baseMs: 10 * MIN, incrementMs: 0, label: "10'+0\"" },
  { id: "15+10", baseMs: 15 * MIN, incrementMs: 10_000, label: "15'+10\"" },
] as const;

export const DEFAULT_PRESET_ID: NamedClockPresetId = "5+3";

export function presetById(id: NamedClockPresetId): ClockPreset {
  const found = CLOCK_PRESETS.find((p) => p.id === id);
  if (!found) return CLOCK_PRESETS.find((p) => p.id === DEFAULT_PRESET_ID)!;
  return found;
}

export function clampBaseMinutes(n: number): number | null {
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  if (rounded < CUSTOM_BASE_MIN_MIN || rounded > CUSTOM_BASE_MIN_MAX) return null;
  return rounded;
}

export function clampIncrementSeconds(n: number): number | null {
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  if (rounded < CUSTOM_INC_SEC_MIN || rounded > CUSTOM_INC_SEC_MAX) return null;
  return rounded;
}

export function controlFromCustom(
  baseMinutes: number,
  incrementSeconds: number,
): ClockControl | null {
  const base = clampBaseMinutes(baseMinutes);
  const inc = clampIncrementSeconds(incrementSeconds);
  if (base == null || inc == null) return null;
  return { baseMs: base * MIN, incrementMs: inc * 1000 };
}

export function formatControlLabel(control: ClockControl): string {
  const mins = Math.round(control.baseMs / MIN);
  const secs = Math.round(control.incrementMs / 1000);
  return `${mins}'+${secs}"`;
}
