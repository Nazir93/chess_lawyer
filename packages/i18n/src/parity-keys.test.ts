import { describe, expect, it } from "vitest";
import { t } from "./index.js";

describe("UI parity i18n keys (spec 0041)", () => {
  it("formats club rating stats labels", () => {
    expect(t("clubRating.gamesCount", { count: 34 })).toBe("34 партий");
    expect(t("clubRating.winRate", { pct: 91 })).toBe("91% побед");
    expect(t("clubRating.tournamentsCount", { count: 3 })).toBe("3 турнира");
    expect(t("clubRating.bestPlace", { place: 1 })).toBe("лучшее — 1-е");
    expect(t("clubRating.gamesTitle")).toBe("История партий");
    expect(t("clubRating.provisionalValue", { rating: 1200 })).toBe("1200?");
    expect(t("clubRating.countLabelMore", { count: 40 })).toBe("40+ участников");
  });

  it("exposes catalog member and clock titles", () => {
    expect(t("catalog.memberTitle")).toBe("Профиль");
    expect(t("clock.title")).toBe("Часы");
  });

  it("exposes trainers sprint keys (spec 0055)", () => {
    expect(t("now.openSprint")).toBe("Спринт");
    expect(t("trainers.sprintTitle")).toBe("Спринт");
    expect(t("trainers.again")).toBe("Ещё раз");
  });

  it("exposes trainers hub keys (spec 0056)", () => {
    expect(t("now.openTrainers")).toBe("Тренажёры");
    expect(t("trainers.hubTitle")).toBe("Тренажёры");
    expect(t("trainers.mate1Title")).toBe("Мат в 1");
    expect(t("trainers.toHub")).toBe("К тренажёрам");
  });

  it("exposes trainers mate in N keys (spec 0059)", () => {
    expect(t("trainers.mateNTitle")).toBe("Мат в N");
    expect(t("trainers.mateNBlurb")).toMatch(/ходов/i);
    expect(t("trainers.mateNProgress", { mateIn: 2, move: 1, moves: 2 })).toMatch(
      /Мат в 2/,
    );
    expect(t("trainers.mateNDoneTitle")).toMatch(/Мат в N/);
  });

  it("exposes S10 registration confirm keys (spec 0075)", () => {
    expect(t("events.registerConfirmed")).toMatch(/записаны/i);
    expect(t("events.waitlistConfirmed", { position: 3 })).toMatch(/3/);
    expect(t("events.offerExpired")).toMatch(/истекло/i);
  });

  it("exposes trainers quiz keys (spec 0060)", () => {
    expect(t("trainers.quizTitle")).toBe("Эрудиция");
    expect(t("trainers.quizBlurb")).toMatch(/вопрос/i);
    expect(t("trainers.quizWrong")).toMatch(/Неверный/i);
    expect(t("trainers.quizDoneTitle")).toMatch(/Эрудиция/);
    expect(t("trainers.quizDoneBody", { solved: 2, skipped: 1 })).toMatch(
      /первого раза/,
    );
    expect(t("trainers.quizItems.q01.prompt")).toMatch(/клет/);
    expect(t("trainers.quizItems.q01.c2")).toBe("64");
  });

  it("exposes visual parity host and Now copy (spec 0057)", () => {
    expect(t("events.organizerLabel", { name: "Анна" })).toBe("Анна · организатор");
    expect(t("now.emptyTitle")).toBe("Ничего не идёт");
    expect(t("now.emptyBody")).toMatch(/стол/i);
    expect(t("now.emptyBody")).toMatch(/тренажёр/i);
    expect(t("now.openClock")).toBe("Открыть часы");
    expect(t("now.openTrainers")).toBe("Тренажёры");
  });

  it("exposes Phase D invite / application / install copy (spec 0057)", () => {
    expect(t("invites.eyebrow")).toBe("Вступление");
    expect(t("application.eyebrow")).toBe("Заявка");
    expect(t("application.professionHint")).toMatch(/администратор/i);
    expect(t("auth.installBenefits")).toMatch(/иконка/i);
    expect(t("auth.openInBrowser")).toMatch(/браузер/i);
    expect(t("auth.installOnBrowser")).toBe("В браузере");
    expect(t("auth.copyUrlFailed").length).toBeGreaterThan(10);
    expect(t("auth.installIosStep5").length).toBeGreaterThan(10);
    expect(t("auth.installAndroidStep1").length).toBeGreaterThan(10);
  });

  it("exposes admin A06 create toggle copy (spec 0058)", () => {
    expect(t("admin.eventsCreateSectionBasics")).toBe("Основное");
    expect(t("admin.eventsCreateSectionToggles")).toBe("Параметры");
    expect(t("admin.eventsCreateSectionTournament")).toBe("Турнир");
    expect(t("admin.eventsFreePlayHint")).toMatch(/свободная игра/i);
    expect(t("admin.eventsUnratedHint")).toMatch(/без рейтинга/i);
    expect(t("admin.eventsConsentNote")).toMatch(/персональных данных/i);
    expect(t("admin.eventsPrivacyAck")).toMatch(/политик/i);
    expect(t("admin.eventsPrivacyLink")).toMatch(/ПДн/i);
    expect(t("admin.eventsVenueMapOpen")).toMatch(/карт/i);
    expect(t("admin.eventsUnratedLockedHint")).toMatch(/турнир/i);
  });

  it("keeps inbox empty and push banner copy", () => {
    expect(t("inbox.emptyTitle")).toBe("Пока пусто");
    expect(t("inbox.emptyBody")).toMatch(/заявк/i);
    expect(t("inbox.pushBannerInstallTitle")).toMatch(/Установите/i);
    expect(t("inbox.pushBannerInstallBody")).toMatch(/заблокированном/i);
    expect(t("inbox.pushBannerTitle")).toBe("Уведомления на устройстве");
    expect(t("inbox.pushBannerBody")).toMatch(/push/i);
  });

  it("exposes Milestone C profile language keys (spec 0047)", () => {
    expect(t("profile.menuLanguage")).toBe("Язык");
    expect(t("profile.languageRu")).toBe("Русский");
    expect(t("profile.languageEn")).toBe("English");
    expect(t("profile.languageHint")).toMatch(/бот/i);
    expect(t("profile.languageHint")).toMatch(/момент/i);
    expect(t("profile.tilesSection")).toBe("Сводка");
  });

  it("exposes S15 profession admin-only hints", () => {
    expect(t("profile.professionHint")).toMatch(/администратор/i);
    expect(t("profile.specializationHint")).toMatch(/администратор/i);
    expect(t("profile.visTelegramHint")).toMatch(/Telegram/i);
  });

  it("exposes sprint lobby copy (spec 0055)", () => {
    expect(t("trainers.sprintStart")).toMatch(/спринт/i);
    expect(t("trainers.sprintIntro")).toMatch(/Таймер/i);
  });

  it("exposes profile light theme label (spec 0042)", () => {
    expect(t("profile.themeLight")).toBe("Светлая тема");
  });
});
