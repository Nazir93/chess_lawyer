import { useEffect, useState } from "react";
import { bindClockChrome } from "../../platform/telegram/game-chrome.js";
import { MateNScreen } from "./MateNScreen.js";
import { QuizScreen } from "./QuizScreen.js";
import { SprintScreen } from "./SprintScreen.js";
import { TrainersHub, type TrainerMode } from "./TrainersHub.js";

type Props = {
  onBack: () => void;
  onBell?: () => void;
  unreadCount?: number;
};

type Flow = { kind: "hub" } | { kind: "mode"; mode: TrainerMode };

export function TrainersFlow({ onBack, onBell, unreadCount = 0 }: Props) {
  const [flow, setFlow] = useState<Flow>({ kind: "hub" });

  useEffect(() => {
    if (flow.kind !== "hub") return;
    return bindClockChrome(onBack);
  }, [flow.kind, onBack]);

  if (flow.kind === "hub") {
    return (
      <TrainersHub
        onPick={(mode) => setFlow({ kind: "mode", mode })}
        onBack={onBack}
        onBell={onBell}
        unreadCount={unreadCount}
      />
    );
  }

  if (flow.mode === "mateN") {
    return (
      <MateNScreen
        onBack={() => setFlow({ kind: "hub" })}
        onBell={onBell}
        unreadCount={unreadCount}
      />
    );
  }

  if (flow.mode === "quiz") {
    return (
      <QuizScreen
        onBack={() => setFlow({ kind: "hub" })}
        onBell={onBell}
        unreadCount={unreadCount}
      />
    );
  }

  return (
    <SprintScreen
      variant={flow.mode === "mate1" ? "mate1" : "sprint"}
      onBack={() => setFlow({ kind: "hub" })}
      onBell={onBell}
      unreadCount={unreadCount}
    />
  );
}
