export type ClockPresetId = "1+0" | "3+2" | "5+3" | "10+0" | "15+10";

export type ClockPreset = {
  id: ClockPresetId;
  baseMs: number;
  incrementMs: number;
  label: string;
};

const MIN = 60_000;

export const CLOCK_PRESETS: readonly ClockPreset[] = [
  { id: "1+0", baseMs: 1 * MIN, incrementMs: 0, label: "1'+0\"" },
  { id: "3+2", baseMs: 3 * MIN, incrementMs: 2_000, label: "3'+2\"" },
  { id: "5+3", baseMs: 5 * MIN, incrementMs: 3_000, label: "5'+3\"" },
  { id: "10+0", baseMs: 10 * MIN, incrementMs: 0, label: "10'+0\"" },
  { id: "15+10", baseMs: 15 * MIN, incrementMs: 10_000, label: "15'+10\"" },
] as const;

export const DEFAULT_PRESET_ID: ClockPresetId = "5+3";

export function presetById(id: ClockPresetId): ClockPreset {
  const found = CLOCK_PRESETS.find((p) => p.id === id);
  if (!found) return CLOCK_PRESETS.find((p) => p.id === DEFAULT_PRESET_ID)!;
  return found;
}
