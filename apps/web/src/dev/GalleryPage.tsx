import { useMemo, useState } from "react";
import { formatDelta, t } from "@lcc/i18n";
import {
  AppHeader,
  Badge,
  BrandMark,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  EventCard,
  FilterSheet,
  MetricTiles,
  OfflineState,
  RatingRow,
  SessionEndedState,
  SettingsRow,
  SettingsSwitchRow,
  SkeletonEventCard,
  StandingsRow,
  SuspendedState,
  TabBar,
  TextField,
  ThemeRoot,
  TimerBar,
  UpdateRequiredState,
  WdlBar,
  statusTone,
  type ThemeMode,
} from "@lcc/ui";
import { fixtures } from "./fixtures.js";

export function GalleryPage() {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [tab, setTab] = useState<"home" | "events" | "rating" | "profile">("home");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [notify, setNotify] = useState(true);
  const now = useMemo(() => Date.now(), []);

  return (
    <ThemeRoot theme={theme}>
      <div style={{ maxWidth: 480, margin: "0 auto", paddingBottom: 96 }}>
        <AppHeader title={t("gallery.title")} />
        <div style={{ display: "flex", gap: 8, padding: 16 }}>
          <Button
            variant={theme === "light" ? "primary" : "secondary"}
            onClick={() => setTheme("light")}
          >
            {t("gallery.themeLight")}
          </Button>
          <Button
            variant={theme === "dark" ? "primary" : "secondary"}
            onClick={() => setTheme("dark")}
          >
            {t("gallery.themeDark")}
          </Button>
        </div>

        <section style={{ padding: 16, display: "grid", gap: 16 }}>
          <BrandMark />
          <EventCard
            {...fixtures.event}
            ctaLabel={t("actions.register")}
            statusSlot={
              <Badge tone={statusTone("event", "published")}>
                {t("status.event.published")}
              </Badge>
            }
          />
          <SkeletonEventCard />
          {fixtures.rating.map((row) => (
            <RatingRow key={row.rank} {...row} />
          ))}
          <StandingsRow rank={1} name="Елена Н." rating={1840} wdlLabel="+4 =1 −0" />
          <WdlBar wins={4} draws={1} losses={0} />
          <MetricTiles
            items={[
              { label: "Рейтинг", value: "1840" },
              { label: "Δ", value: formatDelta(12) },
              { label: "Турниры", value: "12" },
              { label: "Партии", value: "48" },
            ]}
          />
          <TextField label="Имя" name="name" defaultValue="Анна В." />
          <SettingsRow label="Язык" />
          <SettingsSwitchRow
            label="Уведомления"
            checked={notify}
            onCheckedChange={setNotify}
          />
          <TimerBar expiresAt={new Date(now + 125_000).toISOString()} now={now} />
          <TimerBar expiresAt={new Date(now - 1000).toISOString()} now={now} />
          <div style={{ display: "flex", gap: 8 }}>
            <Button variant="secondary" onClick={() => setConfirmOpen(true)}>
              Confirm
            </Button>
            <Button variant="secondary" onClick={() => setSheetOpen(true)}>
              Filter
            </Button>
          </div>
          <EmptyState />
          <ErrorState />
          <OfflineState />
          <SuspendedState />
          <SessionEndedState />
          <UpdateRequiredState />
        </section>

        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            maxWidth: 480,
            margin: "0 auto",
          }}
        >
          <TabBar active={tab} onChange={setTab} />
        </div>

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Подтвердить действие?"
          body="Это демонстрация модального окна."
          onConfirm={() => undefined}
        />
        <FilterSheet open={sheetOpen} onOpenChange={setSheetOpen} title="Фильтр">
          <TextField label="Специализация" name="spec" />
        </FilterSheet>
      </div>
    </ThemeRoot>
  );
}
