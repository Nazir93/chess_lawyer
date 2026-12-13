import {
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Home,
  Trophy,
  User,
} from "lucide-react";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { formatDuration, t } from "@lcc/i18n";
import { SpotlightCard } from "./motion.js";
import { Avatar, AvatarStack, Button, Switch } from "./primitives.js";
import { cn } from "../lib/cn.js";

/**
 * Chess queen + scales — approved artwork (`docs/design/brand/`).
 * Light: green on white; dark: white on emerald.
 */
export function BrandMark({ showWordmark = true }: { showWordmark?: boolean }) {
  return (
    <div className="lcc-brand">
      <img
        className="lcc-brand__mark lcc-brand__mark--light"
        src="/brand-mark-light.png"
        alt=""
        width={48}
        height={48}
        decoding="async"
      />
      <img
        className="lcc-brand__mark lcc-brand__mark--dark"
        src="/brand-mark-dark.png"
        alt=""
        width={48}
        height={48}
        decoding="async"
      />
      {showWordmark ? (
        <div>
          <p className="lcc-brand__meta">{t("brand.meta")}</p>
          <h1 className="lcc-brand__title">{t("brand.name")}</h1>
        </div>
      ) : null}
    </div>
  );
}

export function EventCard({
  title,
  placeLine,
  dateLine,
  coverUrl,
  hostName,
  spotsLabel,
  ctaLabel,
  avatars = [],
  peopleTotal,
  onCta,
  past,
  statusSlot,
  resultsTop = [],
}: {
  title: string;
  placeLine: string;
  dateLine: string;
  coverUrl?: string;
  hostName?: string;
  spotsLabel?: string;
  ctaLabel?: string;
  avatars?: Array<{ name: string; src?: string }>;
  /** Total registered (or known) people; drives AvatarStack +N beyond preview slice. */
  peopleTotal?: number;
  onCta?: () => void;
  past?: boolean;
  statusSlot?: ReactNode;
  /** Spec 0050: up to 3 podium rows on past cards. */
  resultsTop?: Array<{ place: number; displayName: string; pointsLabel: string }>;
}) {
  const shown = Math.min(avatars.length, 5);
  const total = peopleTotal ?? avatars.length;
  const overflow = total > shown ? `+${total - shown}` : undefined;

  return (
    <SpotlightCard className="lcc-event-card" tilt>
      <div className="lcc-event-card__media">
        {coverUrl ? (
          <img className="lcc-event-card__cover" src={coverUrl} alt="" />
        ) : (
          <div className="lcc-event-card__cover" />
        )}
        {statusSlot ? <div className="lcc-event-card__status">{statusSlot}</div> : null}
      </div>
      <div className="lcc-event-card__body">
        <h2 className="lcc-event-card__title">{title}</h2>
        {hostName ? <p className="lcc-event-card__host">{hostName}</p> : null}
        <p className="lcc-event-card__meta">
          {placeLine}
          {placeLine && dateLine ? " · " : ""}
          {dateLine}
          {spotsLabel ? ` · ${spotsLabel}` : ""}
        </p>
        {past && resultsTop.length > 0 ? (
          <ul className="lcc-event-card__podium">
            {resultsTop.slice(0, 3).map((row, index) => (
              <li key={`${index}-${row.place}`}>
                <StandingsRow
                  rank={row.place}
                  name={row.displayName}
                  pointsLabel={row.pointsLabel}
                  medal={row.place <= 3}
                />
              </li>
            ))}
          </ul>
        ) : null}
        <div className="lcc-event-card__footer">
          {avatars.length ? (
            <AvatarStack people={avatars.slice(0, 5)} overflowLabel={overflow} />
          ) : (
            <span />
          )}
          {ctaLabel && onCta ? (
            <Button variant={past ? "secondary" : "primary"} onClick={onCta}>
              {ctaLabel}
            </Button>
          ) : null}
        </div>
      </div>
    </SpotlightCard>
  );
}

export function EventCardPast(props: Parameters<typeof EventCard>[0]) {
  return <EventCard {...props} past />;
}

export function RatingRow({
  rank,
  name,
  rating,
  deltaLabel,
  deltaTone,
  meta,
  avatarSrc,
}: {
  rank: number;
  name: string;
  rating: number;
  deltaLabel?: string;
  /** positive | negative | zero — colors the delta label */
  deltaTone?: "positive" | "negative" | "zero";
  meta?: string;
  avatarSrc?: string;
}) {
  return (
    <div
      className={cn("lcc-row", "lcc-row--with-avatar", rank <= 3 && "lcc-row--medal")}
    >
      <strong className="lcc-row__rank">{rank}</strong>
      <Avatar name={name} src={avatarSrc} />
      <div>
        <div>{name}</div>
        {meta ? <div className="lcc-event-card__meta">{meta}</div> : null}
      </div>
      <div className="lcc-row__rating">
        <span className="lcc-row__rating-value">{rating}</span>
        {deltaLabel ? (
          <span
            className={cn(
              "lcc-delta",
              deltaTone === "positive" && "lcc-delta--pos",
              deltaTone === "negative" && "lcc-delta--neg",
            )}
          >
            {deltaLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function ShareEveningCard({
  displayName,
  avatarSrc,
  place,
  placeLabel,
  pointsLabel,
  pointsSubLabel,
  ratingDeltaLabel,
  ratingSubLabel,
  venueLine,
  dateLine,
  siteLabel,
  brandLabel = t("brand.name"),
  eveningLabel,
}: {
  displayName: string;
  avatarSrc?: string;
  place: number;
  placeLabel: string;
  pointsLabel: string;
  pointsSubLabel: string;
  ratingDeltaLabel?: string;
  ratingSubLabel?: string;
  venueLine: string;
  dateLine: string;
  siteLabel?: string;
  brandLabel?: string;
  eveningLabel: string;
}) {
  return (
    <article className="lcc-share-card" data-testid="share-evening-card">
      <header className="lcc-share-card__head">
        <span>{brandLabel}</span>
        <span>{eveningLabel}</span>
      </header>
      <div className="lcc-share-card__person">
        <Avatar name={displayName} src={avatarSrc} />
        <strong>{displayName}</strong>
      </div>
      <p className="lcc-share-card__place">
        <span className="lcc-share-card__place-num">{place}</span>
        <span>{placeLabel}</span>
      </p>
      <div className="lcc-share-card__stats">
        <div className="lcc-share-card__stat">
          <strong>{pointsLabel}</strong>
          <span>{pointsSubLabel}</span>
        </div>
        {ratingDeltaLabel ? (
          <div className="lcc-share-card__stat">
            <strong
              className={cn(
                ratingDeltaLabel.startsWith("+") && "lcc-delta--pos",
                ratingDeltaLabel.startsWith("−") || ratingDeltaLabel.startsWith("-")
                  ? "lcc-delta--neg"
                  : false,
              )}
            >
              {ratingDeltaLabel}
            </strong>
            {ratingSubLabel ? <span>{ratingSubLabel}</span> : null}
          </div>
        ) : null}
      </div>
      <footer className="lcc-share-card__foot">
        <p>{venueLine}</p>
        <p>{dateLine}</p>
        {siteLabel ? <p className="lcc-share-card__site">{siteLabel}</p> : null}
      </footer>
    </article>
  );
}

export function StandingsRow({
  rank,
  name,
  rating,
  ratingDelta,
  ratingDeltaLabel,
  ratingDeltaTone,
  wdlLabel,
  pointsLabel,
  medal,
  avatarSrc,
}: {
  rank: number;
  name: string;
  rating?: number | null;
  /** Raw delta; prefer ratingDeltaLabel when formatting lives in the app. */
  ratingDelta?: number | null;
  ratingDeltaLabel?: string;
  ratingDeltaTone?: "positive" | "negative" | "zero";
  wdlLabel?: string;
  pointsLabel?: string;
  /** Highlight places 1–3 */
  medal?: boolean;
  avatarSrc?: string | null;
}) {
  const showAvatar = avatarSrc !== undefined;
  const deltaText =
    ratingDeltaLabel ??
    (ratingDelta != null
      ? ratingDelta > 0
        ? `+${ratingDelta}`
        : String(ratingDelta)
      : null);
  const deltaTone =
    ratingDeltaTone ??
    (ratingDelta == null
      ? undefined
      : ratingDelta > 0
        ? "positive"
        : ratingDelta < 0
          ? "negative"
          : "zero");
  return (
    <div
      className={cn(
        "lcc-row",
        showAvatar && "lcc-row--with-avatar",
        medal && "lcc-row--medal",
      )}
    >
      <strong className={medal ? "lcc-medal" : undefined} aria-label={String(rank)}>
        {medal && rank <= 3 ? ["🥇", "🥈", "🥉"][rank - 1] : rank}
      </strong>
      {showAvatar ? <Avatar name={name} src={avatarSrc ?? undefined} /> : null}
      <div>
        <div>{name}</div>
        {rating != null || deltaText != null ? (
          <div className="lcc-event-card__meta">
            {rating != null ? <span>{rating}</span> : null}
            {rating != null && deltaText != null ? " " : null}
            {deltaText != null ? (
              <span
                className={cn(
                  "lcc-delta",
                  deltaTone === "positive" && "lcc-delta--pos",
                  deltaTone === "negative" && "lcc-delta--neg",
                )}
                aria-label={`Δ ${deltaText}`}
              >
                {deltaText}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="lcc-row__rating">
        {pointsLabel ? <span>{pointsLabel}</span> : null}
        {wdlLabel ? <span className="lcc-event-card__meta">{wdlLabel}</span> : null}
      </div>
    </div>
  );
}

export function MetricTiles({
  items,
}: {
  items: Array<{ label: string; value: string }>;
}) {
  return (
    <div className="lcc-metrics">
      {items.map((item) => (
        <div className="lcc-metric" key={item.label}>
          <p className="lcc-metric__value">{item.value}</p>
          <p className="lcc-metric__label">{item.label}</p>
        </div>
      ))}
    </div>
  );
}

export function RatingHistogram({
  bands,
  ariaLabel,
}: {
  bands: Array<{ id: string; label: string; count: number }>;
  ariaLabel: string;
}) {
  const max = Math.max(1, ...bands.map((b) => b.count));
  return (
    <div className="lcc-hist" role="img" aria-label={ariaLabel}>
      {bands.map((band) => (
        <div className="lcc-hist__col" key={band.id}>
          <p className="lcc-hist__count">{band.count}</p>
          <div className="lcc-hist__bar-wrap">
            <div
              className={cn(
                "lcc-hist__bar",
                band.count === 0 && "lcc-hist__bar--empty",
                band.id === "novice" && "lcc-hist__bar--novice",
              )}
              style={{
                height: band.count === 0 ? 0 : `${(band.count / max) * 100}%`,
              }}
              title={`${band.label}: ${band.count}`}
            />
          </div>
          <p className="lcc-hist__label">{band.label}</p>
        </div>
      ))}
    </div>
  );
}

export function StrengthScatter({
  points,
  ariaLabel,
  emptyLabel,
}: {
  points: Array<{ rating: number; scoreRate: number }>;
  ariaLabel: string;
  emptyLabel: string;
}) {
  if (points.length === 0) {
    return <p className="lcc-scatter__empty">{emptyLabel}</p>;
  }
  const minR = Math.min(...points.map((p) => p.rating));
  const maxR = Math.max(...points.map((p) => p.rating));
  const span = maxR - minR;
  const w = 280;
  const h = 140;
  const pad = 12;
  const plotW = w - pad * 2;
  const plotH = h - pad * 2;
  const midY = h - pad - 0.5 * plotH;
  return (
    <svg
      className="lcc-scatter"
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={ariaLabel}
    >
      <line
        className="lcc-scatter__axis"
        x1={pad}
        y1={h - pad}
        x2={w - pad}
        y2={h - pad}
      />
      <line className="lcc-scatter__axis" x1={pad} y1={pad} x2={pad} y2={h - pad} />
      <line className="lcc-scatter__mid" x1={pad} y1={midY} x2={w - pad} y2={midY} />
      {points.map((p, i) => {
        const x =
          span === 0 ? pad + plotW / 2 : pad + ((p.rating - minR) / span) * plotW;
        const y = h - pad - p.scoreRate * plotH;
        return (
          <circle
            key={`${p.rating}-${p.scoreRate}-${i}`}
            className="lcc-scatter__dot"
            cx={x}
            cy={y}
            r={4}
          />
        );
      })}
    </svg>
  );
}

export function WdlBar({
  wins,
  draws,
  losses,
  gamesLabel,
  winRateLabel,
}: {
  wins: number;
  draws: number;
  losses: number;
  /** Optional header left, e.g. "34 партии" */
  gamesLabel?: string;
  /** Optional header right, e.g. "91% побед" */
  winRateLabel?: string;
}) {
  const total = wins + draws + losses;
  const wPct = total > 0 ? (wins / total) * 100 : 0;
  const dPct = total > 0 ? (draws / total) * 100 : 0;
  const lPct = total > 0 ? (losses / total) * 100 : 0;
  return (
    <div
      className="lcc-wdl"
      aria-label={`${t("wdl.w")} ${wins}, ${t("wdl.d")} ${draws}, ${t("wdl.l")} ${losses}`}
    >
      {gamesLabel || winRateLabel ? (
        <div className="lcc-wdl__head">
          <span>{gamesLabel}</span>
          <span>{winRateLabel}</span>
        </div>
      ) : null}
      <div className="lcc-wdl__track" aria-hidden>
        {wPct > 0 ? (
          <span
            className="lcc-wdl__seg lcc-wdl__seg--w"
            style={{ width: `${wPct}%` }}
          />
        ) : null}
        {dPct > 0 ? (
          <span
            className="lcc-wdl__seg lcc-wdl__seg--d"
            style={{ width: `${dPct}%` }}
          />
        ) : null}
        {lPct > 0 ? (
          <span
            className="lcc-wdl__seg lcc-wdl__seg--l"
            style={{ width: `${lPct}%` }}
          />
        ) : null}
        {total === 0 ? <span className="lcc-wdl__seg lcc-wdl__seg--empty" /> : null}
      </div>
      <div className="lcc-wdl__legend">
        <span className="lcc-wdl__w">
          <i className="lcc-wdl__dot lcc-wdl__dot--w" aria-hidden />
          {wins} {t("wdl.w")}
        </span>
        <span className="lcc-wdl__d">
          <i className="lcc-wdl__dot lcc-wdl__dot--d" aria-hidden />
          {draws} {t("wdl.d")}
        </span>
        <span className="lcc-wdl__l">
          <i className="lcc-wdl__dot lcc-wdl__dot--l" aria-hidden />
          {losses} {t("wdl.l")}
        </span>
      </div>
    </div>
  );
}

export function GameRow({
  whiteName,
  blackName,
  resultLabel,
  deltaLabel,
}: {
  whiteName: string;
  blackName: string;
  resultLabel: string;
  deltaLabel?: string;
}) {
  return (
    <div className="lcc-row">
      <Avatar name={whiteName} />
      <div>
        <div>
          {whiteName} — {blackName}
        </div>
        <div className="lcc-event-card__meta">{resultLabel}</div>
      </div>
      <div>{deltaLabel}</div>
    </div>
  );
}

export function SettingsRow({
  label,
  onClick,
}: {
  label: string;
  onClick?: () => void;
}) {
  return (
    <button type="button" className="lcc-settings-row" onClick={onClick}>
      <span>{label}</span>
      <ChevronRight size={18} aria-hidden />
    </button>
  );
}

export function SettingsSwitchRow({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}) {
  return (
    <div className="lcc-settings-row">
      <span className="lcc-settings-row__text">
        <span>{label}</span>
        {description ? (
          <span className="lcc-settings-row__description">{description}</span>
        ) : null}
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} aria-label={label} />
    </div>
  );
}

export function PhotoUpload({
  previewUrl,
  onPick,
  onRemove,
}: {
  previewUrl?: string;
  onPick?: () => void;
  onRemove?: () => void;
}) {
  return (
    <div className="lcc-photo">
      {previewUrl ? (
        <img className="lcc-photo__preview" src={previewUrl} alt="" />
      ) : (
        <div className="lcc-photo__preview" />
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <Button variant="secondary" onClick={onPick}>
          {t("actions.upload")}
        </Button>
        {previewUrl ? (
          <Button variant="ghost" onClick={onRemove}>
            {t("actions.remove")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function TimerBar({ expiresAt, now }: { expiresAt: string; now: number }) {
  const remaining = new Date(expiresAt).getTime() - now;
  const expired = remaining <= 0;
  return (
    <div className="lcc-timer" role="timer">
      <span>{t("timer.label")}</span>
      <span>{expired ? t("timer.expired") : formatDuration(remaining)}</span>
    </div>
  );
}

let lastTabIndex: number | null = null;

export function TabBar({
  active,
  onChange,
}: {
  active: "home" | "events" | "rating" | "profile";
  onChange: (id: "home" | "events" | "rating" | "profile") => void;
}) {
  const items = [
    { id: "home" as const, label: t("nav.home"), Icon: Home },
    { id: "events" as const, label: t("nav.events"), Icon: Calendar },
    { id: "rating" as const, label: t("nav.rating"), Icon: Trophy },
    { id: "profile" as const, label: t("nav.profile"), Icon: User },
  ];
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === active),
  );
  // Every screen mounts its own TabBar, so the thumb starts where the previous one stood.
  const [thumbIndex, setThumbIndex] = useState(lastTabIndex ?? activeIndex);
  useLayoutEffect(() => {
    lastTabIndex = activeIndex;
    if (thumbIndex === activeIndex) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        setThumbIndex(activeIndex);
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [activeIndex, thumbIndex]);
  return (
    <nav className="lcc-tab-bar" aria-label={t("a11y.mainNav")}>
      <span className="lcc-tab-bar__glass" aria-hidden />
      <span className="lcc-tab-bar__sheen" aria-hidden />
      <span
        className="lcc-tab-bar__thumb"
        aria-hidden
        style={{ transform: `translate3d(${thumbIndex * 100}%, 0, 0)` }}
      >
        <span className="lcc-tab-bar__thumb-fill" />
      </span>
      {items.map(({ id, label, Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            className={cn("lcc-tab", isActive && "lcc-tab--active")}
            aria-current={isActive ? "page" : undefined}
            onClick={() => onChange(id)}
          >
            <span className="lcc-tab__icon-wrap">
              <Icon
                className="lcc-tab__icon"
                size={22}
                strokeWidth={isActive ? 2.35 : 1.5}
                aria-hidden
              />
            </span>
            <span className="lcc-tab__label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function AppHeader({
  title,
  onBack,
  onBell,
  unreadCount = 0,
}: {
  title: string;
  onBack?: () => void;
  onBell?: () => void;
  unreadCount?: number;
}) {
  return (
    <header className="lcc-header">
      {onBack ? (
        <button
          type="button"
          className="lcc-icon-btn"
          aria-label={t("actions.back")}
          onClick={onBack}
        >
          <ChevronLeft size={20} strokeWidth={1.5} aria-hidden />
        </button>
      ) : (
        <div className="lcc-header__brand">
          <BrandMark showWordmark={false} />
        </div>
      )}
      <h1 className="lcc-header__title">{title}</h1>
      {onBell ? (
        <button
          type="button"
          className="lcc-icon-btn lcc-icon-btn--bell"
          aria-label={t("a11y.notifications")}
          onClick={onBell}
        >
          <Bell size={20} strokeWidth={1.5} aria-hidden />
          {unreadCount > 0 ? (
            <span className="lcc-bell-badge" aria-hidden>
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </button>
      ) : (
        <span style={{ width: 44 }} />
      )}
    </header>
  );
}
