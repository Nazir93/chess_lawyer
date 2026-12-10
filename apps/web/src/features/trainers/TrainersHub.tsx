import { t } from "@lcc/i18n";
import { AppHeader, Button } from "@lcc/ui";

export type TrainerMode = "sprint" | "mate1" | "mateN" | "quiz";

type Props = {
  onPick: (mode: TrainerMode) => void;
  onBack: () => void;
  onBell?: () => void;
  unreadCount?: number;
};

export function TrainersHub({ onPick, onBack, onBell, unreadCount = 0 }: Props) {
  return (
    <div className="app-shell trainers-hub">
      <AppHeader
        title={t("trainers.hubTitle")}
        onBack={onBack}
        onBell={onBell}
        unreadCount={unreadCount}
      />
      <main className="trainers-hub-main">
        <p className="muted">{t("trainers.hubBody")}</p>
        <ul className="trainers-mode-list">
          <li>
            <button
              type="button"
              className="trainers-mode-card"
              onClick={() => onPick("sprint")}
            >
              <span className="trainers-mode-card__title">
                {t("trainers.sprintTitle")}
              </span>
              <span className="muted trainers-mode-card__body">
                {t("trainers.sprintBlurb")}
              </span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className="trainers-mode-card"
              onClick={() => onPick("mate1")}
            >
              <span className="trainers-mode-card__title">
                {t("trainers.mate1Title")}
              </span>
              <span className="muted trainers-mode-card__body">
                {t("trainers.mate1Blurb")}
              </span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className="trainers-mode-card"
              onClick={() => onPick("mateN")}
            >
              <span className="trainers-mode-card__title">
                {t("trainers.mateNTitle")}
              </span>
              <span className="muted trainers-mode-card__body">
                {t("trainers.mateNBlurb")}
              </span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className="trainers-mode-card"
              onClick={() => onPick("quiz")}
            >
              <span className="trainers-mode-card__title">
                {t("trainers.quizTitle")}
              </span>
              <span className="muted trainers-mode-card__body">
                {t("trainers.quizBlurb")}
              </span>
            </button>
          </li>
        </ul>
        <div className="sprint-actions">
          <Button type="button" variant="ghost" onClick={onBack}>
            {t("trainers.toHome")}
          </Button>
        </div>
      </main>
    </div>
  );
}
