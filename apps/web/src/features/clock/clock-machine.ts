import {
  DEFAULT_PRESET_ID,
  controlFromCustom,
  presetById,
  type ClockControl,
  type ClockPresetId,
  type NamedClockPresetId,
} from "./presets.js";

export type ClockSide = "top" | "bottom";

export type ClockOpponent = {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
};

export type ClockStatus = "idle" | "running" | "paused" | "finished";

export type ClockState = {
  presetId: ClockPresetId;
  control: ClockControl;
  status: ClockStatus;
  activeSide: ClockSide | null;
  remainingMs: { top: number; bottom: number };
  flaggedSide: ClockSide | null;
  opponent: ClockOpponent | null;
  startedAtPerf: number | null;
  lastTapAt: number | null;
};

export type ClockEvent =
  | { type: "tap"; side: ClockSide }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "reset" }
  | { type: "tick" }
  | { type: "setPreset"; presetId: NamedClockPresetId }
  | {
      type: "setCustomControl";
      baseMinutes: number;
      incrementSeconds: number;
    }
  | { type: "setOpponent"; opponent: ClockOpponent | null };

export const TAP_DEBOUNCE_MS = 150;

function stateFromControl(presetId: ClockPresetId, control: ClockControl): ClockState {
  return {
    presetId,
    control,
    status: "idle",
    activeSide: null,
    remainingMs: { top: control.baseMs, bottom: control.baseMs },
    flaggedSide: null,
    opponent: null,
    startedAtPerf: null,
    lastTapAt: null,
  };
}

export function createInitialClockState(
  presetId: NamedClockPresetId = DEFAULT_PRESET_ID,
): ClockState {
  const preset = presetById(presetId);
  return stateFromControl(preset.id, {
    baseMs: preset.baseMs,
    incrementMs: preset.incrementMs,
  });
}

export function createCustomClockState(control: ClockControl): ClockState {
  return stateFromControl("custom", control);
}

export function liveRemaining(
  state: ClockState,
  nowMs: number,
): {
  top: number;
  bottom: number;
} {
  if (state.status !== "running" || !state.activeSide || state.startedAtPerf == null) {
    return { ...state.remainingMs };
  }
  const elapsed = Math.max(0, nowMs - state.startedAtPerf);
  const active = state.activeSide;
  const next = { ...state.remainingMs };
  next[active] = Math.max(0, state.remainingMs[active] - elapsed);
  return next;
}

function otherSide(side: ClockSide): ClockSide {
  return side === "top" ? "bottom" : "top";
}

function commitElapsed(state: ClockState, nowMs: number): ClockState {
  if (state.status !== "running" || !state.activeSide || state.startedAtPerf == null) {
    return state;
  }
  const remaining = liveRemaining(state, nowMs);
  return {
    ...state,
    remainingMs: remaining,
    startedAtPerf: null,
  };
}

function maybeFlag(state: ClockState): ClockState {
  if (!state.activeSide) return state;
  if (state.remainingMs[state.activeSide] > 0) return state;
  return {
    ...state,
    status: "finished",
    flaggedSide: state.activeSide,
    startedAtPerf: null,
  };
}

function idleBlocked(state: ClockState): boolean {
  return state.status === "running" || state.status === "paused";
}

export function reduceClock(
  state: ClockState,
  event: ClockEvent,
  nowMs: number,
): ClockState {
  switch (event.type) {
    case "tick": {
      if (state.status !== "running") return state;
      const live = liveRemaining(state, nowMs);
      if (!state.activeSide || live[state.activeSide] > 0) return state;
      return {
        ...state,
        remainingMs: live,
        status: "finished",
        flaggedSide: state.activeSide,
        startedAtPerf: null,
      };
    }
    case "pause": {
      if (state.status !== "running") return state;
      const committed = commitElapsed(state, nowMs);
      const flagged = maybeFlag(committed);
      if (flagged.status === "finished") return flagged;
      return { ...committed, status: "paused", startedAtPerf: null };
    }
    case "resume": {
      if (state.status !== "paused" || !state.activeSide) return state;
      return {
        ...state,
        status: "running",
        startedAtPerf: nowMs,
      };
    }
    case "reset": {
      const next =
        state.presetId === "custom"
          ? createCustomClockState(state.control)
          : createInitialClockState(state.presetId);
      return { ...next, opponent: state.opponent };
    }
    case "setPreset": {
      if (idleBlocked(state)) return state;
      return {
        ...createInitialClockState(event.presetId),
        opponent: state.opponent,
      };
    }
    case "setCustomControl": {
      if (idleBlocked(state)) return state;
      const control = controlFromCustom(event.baseMinutes, event.incrementSeconds);
      if (!control) return state;
      return {
        ...createCustomClockState(control),
        opponent: state.opponent,
      };
    }
    case "setOpponent": {
      return { ...state, opponent: event.opponent };
    }
    case "tap": {
      if (state.status === "finished") return state;
      if (state.lastTapAt != null && nowMs - state.lastTapAt < TAP_DEBOUNCE_MS) {
        return state;
      }

      if (state.status === "idle") {
        return {
          ...state,
          status: "running",
          activeSide: event.side,
          startedAtPerf: nowMs,
          lastTapAt: nowMs,
          flaggedSide: null,
        };
      }

      if (state.status === "paused") return state;

      if (state.activeSide !== event.side) return state;

      const committed = commitElapsed(state, nowMs);
      // Flag before Fischer increment: time already at/below zero loses.
      if (committed.remainingMs[event.side] <= 0) {
        return {
          ...committed,
          status: "finished",
          flaggedSide: event.side,
          startedAtPerf: null,
          lastTapAt: nowMs,
        };
      }
      const afterMove: ClockState = {
        ...committed,
        remainingMs: {
          ...committed.remainingMs,
          [event.side]: committed.remainingMs[event.side] + state.control.incrementMs,
        },
      };
      const next = otherSide(event.side);
      return {
        ...afterMove,
        activeSide: next,
        startedAtPerf: nowMs,
        lastTapAt: nowMs,
        status: "running",
      };
    }
    default:
      return state;
  }
}

/** Pause without discard when leaving the screen while running. */
export function pauseForLeave(state: ClockState, nowMs: number): ClockState {
  if (state.status !== "running") return state;
  return reduceClock(state, { type: "pause" }, nowMs);
}
