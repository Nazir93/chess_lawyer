import type { ClockState } from "./clock-machine.js";
import { createCustomClockState, createInitialClockState } from "./clock-machine.js";
import {
  DEFAULT_PRESET_ID,
  type ClockPresetId,
  type NamedClockPresetId,
} from "./presets.js";

const KEY = "lcc.clock.v1";

type Stored = {
  presetId: ClockPresetId;
  control: ClockState["control"];
  status: ClockState["status"];
  activeSide: ClockState["activeSide"];
  remainingMs: ClockState["remainingMs"];
  flaggedSide: ClockState["flaggedSide"];
  opponent: ClockState["opponent"];
};

function isNamedPreset(id: string): id is NamedClockPresetId {
  return (
    id === "1+0" || id === "3+2" || id === "5+3" || id === "10+0" || id === "15+10"
  );
}

export function persistClock(state: ClockState): void {
  try {
    const payload: Stored = {
      presetId: state.presetId,
      control: state.control,
      status: state.status === "running" ? "paused" : state.status,
      activeSide: state.activeSide,
      remainingMs: state.remainingMs,
      flaggedSide: state.flaggedSide,
      opponent: state.opponent,
    };
    if (state.status === "finished") {
      sessionStorage.removeItem(KEY);
      return;
    }
    sessionStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    /* private mode */
  }
}

export function loadClock(): ClockState | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    if (parsed.status === "finished") {
      sessionStorage.removeItem(KEY);
      return null;
    }
    const base =
      parsed.presetId === "custom" && parsed.control
        ? createCustomClockState(parsed.control)
        : createInitialClockState(
            isNamedPreset(parsed.presetId) ? parsed.presetId : DEFAULT_PRESET_ID,
          );
    return {
      ...base,
      control: parsed.control ?? base.control,
      status: parsed.status === "running" ? "paused" : parsed.status,
      activeSide: parsed.activeSide,
      remainingMs: parsed.remainingMs ?? base.remainingMs,
      flaggedSide: parsed.flaggedSide,
      opponent: parsed.opponent,
      startedAtPerf: null,
      lastTapAt: null,
    };
  } catch {
    return null;
  }
}
