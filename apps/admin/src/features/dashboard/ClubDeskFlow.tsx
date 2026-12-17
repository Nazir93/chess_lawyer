import { Fragment, useMemo, useState } from "react";
import { t } from "@lcc/i18n";
import type { AdminDashboardKpis } from "@lcc/contracts";
import type { DashboardNavigateHint } from "./dashboard-nav.js";
import { buildDonutArcs, formatSharePercent } from "./donut-geometry.js";

export type DeskStageKey =
  "members" | "applications" | "registrations" | "upcoming" | "queue";

export type DeskStage = {
  key: DeskStageKey;
  label: string;
  value: number;
  hint: DashboardNavigateHint;
};

const DONUT_SIZE = 168;
const DONUT_STROKE = 16;
const DONUT_RADIUS = (DONUT_SIZE - DONUT_STROKE) / 2;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
const DONUT_GAP = DONUT_STROKE + 5;

/** Operational load for the ring (members stay in the headline). */
const RING_KEYS: DeskStageKey[] = [
  "applications",
  "registrations",
  "upcoming",
  "queue",
];

export function stagesFromKpis(kpis: AdminDashboardKpis): DeskStage[] {
  return [
    {
      key: "members",
      label: t("admin.dashboardKpiMembers"),
      value: kpis.activeMembers,
      hint: "members",
    },
    {
      key: "applications",
      label: t("admin.dashboardKpiApplications"),
      value: kpis.applicationsInReview,
      hint: "applications",
    },
    {
      key: "registrations",
      label: t("admin.dashboardKpiRegistrations"),
      value: kpis.openRegistrations,
      hint: "events",
    },
    {
      key: "upcoming",
      label: t("admin.dashboardKpiUpcoming"),
      value: kpis.upcomingEvents,
      hint: "events",
    },
    {
      key: "queue",
      label: t("admin.dashboardKpiQueue"),
      value: kpis.actionQueueSize,
      hint: "applications",
    },
  ];
}

function stageShare(value: number, total: number): number {
  return total > 0 ? value / total : 0;
}

function DeskDonut({
  stages,
  total,
  activeKey,
  onActivate,
}: {
  stages: DeskStage[];
  total: number;
  activeKey: DeskStageKey | null;
  onActivate: (key: DeskStageKey | null) => void;
}) {
  const arcs = useMemo(
    () =>
      buildDonutArcs(
        stages.map((s) => ({ key: s.key, value: s.value })),
        DONUT_CIRCUMFERENCE,
        DONUT_GAP,
      ),
    [stages],
  );
  const active = stages.find((s) => s.key === activeKey) ?? null;
  const center = active ?? stages.find((s) => s.value > 0) ?? null;
  const ariaLabel = stages.map((s) => `${s.label} ${s.value}`).join(", ");

  return (
    <div className="club-flow-donut" data-has-active={activeKey ? "true" : undefined}>
      <svg
        className="club-flow-donut__svg"
        viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
        role="img"
        aria-label={t("admin.dashboardFlowAria", { detail: ariaLabel })}
      >
        <circle
          className="club-flow-donut__track"
          cx={DONUT_SIZE / 2}
          cy={DONUT_SIZE / 2}
          r={DONUT_RADIUS}
          strokeWidth={DONUT_STROKE}
          fill="none"
        />
        <g transform={`rotate(-90 ${DONUT_SIZE / 2} ${DONUT_SIZE / 2})`}>
          {arcs.map((arc) => (
            <circle
              key={arc.key}
              className={`club-flow-donut__arc club-flow--${arc.key}${
                arc.key === activeKey ? " is-active" : ""
              }`}
              cx={DONUT_SIZE / 2}
              cy={DONUT_SIZE / 2}
              r={DONUT_RADIUS}
              strokeWidth={DONUT_STROKE}
              strokeDasharray={`${arc.dash} ${arc.rest}`}
              strokeDashoffset={arc.offset}
              strokeLinecap={arcs.length > 1 ? "round" : "butt"}
              fill="none"
              onPointerEnter={() => onActivate(arc.key as DeskStageKey)}
              onPointerLeave={() => onActivate(null)}
              onClick={() =>
                onActivate(arc.key === activeKey ? null : (arc.key as DeskStageKey))
              }
            />
          ))}
        </g>
      </svg>
      <div className="club-flow-donut__center" aria-hidden>
        {total > 0 && center ? (
          <>
            <span className="club-flow-donut__pct">
              {formatSharePercent(stageShare(center.value, total))}
            </span>
            <span className="club-flow-donut__caption">{center.label}</span>
          </>
        ) : (
          <span className="club-flow-donut__caption">
            {t("admin.dashboardFlowEmpty")}
          </span>
        )}
      </div>
    </div>
  );
}

function DeskStageCard({
  stage,
  total,
  isActive,
  onActivate,
  onOpen,
}: {
  stage: DeskStage;
  total: number;
  isActive: boolean;
  onActivate: (key: DeskStageKey | null) => void;
  onOpen: (hint: DashboardNavigateHint) => void;
}) {
  const share = stageShare(stage.value, total);
  return (
    <button
      type="button"
      className={`club-flow-stage club-flow--${stage.key}${isActive ? " is-active" : ""}${
        stage.value <= 0 ? " is-empty" : ""
      }`}
      onPointerEnter={() => onActivate(stage.key)}
      onPointerLeave={() => onActivate(null)}
      onFocus={() => onActivate(stage.key)}
      onBlur={() => onActivate(null)}
      onClick={() => onOpen(stage.hint)}
    >
      <span className="club-flow-stage__head">
        <span className="club-flow-stage__dot" aria-hidden />
        <span className="club-flow-stage__label">{stage.label}</span>
      </span>
      <span className="club-flow-stage__value">{stage.value}</span>
      <span className="club-flow-stage__meter" aria-hidden>
        <span
          className="club-flow-stage__meter-fill"
          style={{ width: `${Math.min(share * 100, 100)}%` }}
        />
      </span>
      <span className="club-flow-stage__share">
        {formatSharePercent(share)} {t("admin.dashboardFlowOfWhole")}
      </span>
    </button>
  );
}

export function ClubDeskFlow({
  kpis,
  onNavigate,
}: {
  kpis: AdminDashboardKpis;
  onNavigate: (hint: DashboardNavigateHint) => void;
}) {
  const stages = useMemo(() => stagesFromKpis(kpis), [kpis]);
  const [activeKey, setActiveKey] = useState<DeskStageKey | null>(null);
  const ringStages = useMemo(
    () => stages.filter((s) => RING_KEYS.includes(s.key)),
    [stages],
  );
  const ringTotal = ringStages.reduce((sum, s) => sum + s.value, 0);
  const allTotal = stages.reduce((sum, s) => sum + s.value, 0);
  const members = stages.find((s) => s.key === "members");

  return (
    <section className="club-flow-card" aria-labelledby="club-flow-h">
      <div className="club-flow-card__head">
        <div>
          <h3 id="club-flow-h" className="club-flow-card__title">
            {t("admin.dashboardFlowTitle")}
          </h3>
          <p className="club-flow-card__subtitle">{t("admin.dashboardFlowSubtitle")}</p>
        </div>
      </div>

      <div className="club-flow">
        <div className="club-flow__top">
          <DeskDonut
            stages={ringStages}
            total={ringTotal}
            activeKey={activeKey && RING_KEYS.includes(activeKey) ? activeKey : null}
            onActivate={setActiveKey}
          />
          <div className="club-flow__headline">
            <span className="club-flow__eyebrow">{t("admin.dashboardFlowNow")}</span>
            <span className="club-flow__total">{members?.value ?? 0}</span>
            <span className="club-flow__note">{t("admin.dashboardKpiMembers")}</span>
            <div className="club-flow__chips" aria-label={t("admin.dashboardFlowLoad")}>
              <span className="club-flow__chip">
                <span className="club-flow__chip-label">
                  {t("admin.dashboardFlowLoad")}
                </span>
                <strong>{ringTotal}</strong>
              </span>
              <span className="club-flow__chip">
                <span className="club-flow__chip-label">
                  {t("admin.dashboardKpiQueue")}
                </span>
                <strong>{kpis.actionQueueSize}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="club-flow__stages">
          {stages.map((stage, i) => (
            <Fragment key={stage.key}>
              {i > 0 ? (
                <span className="club-flow__arrow" aria-hidden>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M9 6l6 6-6 6"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              ) : null}
              <DeskStageCard
                stage={stage}
                total={Math.max(allTotal, 1)}
                isActive={activeKey === stage.key}
                onActivate={setActiveKey}
                onOpen={onNavigate}
              />
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}
