# 0041. UI parity: оболочка и главная (рефы 04 / 05 / 12)

**Date**: 2026-11-30
**Status**: Accepted

## Summary

Членское приложение уже отдаёт данные по ТЗ, но экраны выглядят как текстовые списки на Ivory. Этот срез делает оболочку (шапка, TabBar с иконками, тёмная тема Emerald по умолчанию) и главную S06 лентой карточек как на референсах 04 / 05 / 12, в палитре Modern Heritage (Emerald / Champagne / Ivory / Graphite), без бренда VibeChess. Остальные экраны (S08–S09, S12, S13, S15) идут follow-up вехами той же фичи 43 после визуальной приёмки главной.

## Requirements

**User stories**:

- Как член, я открываю приложение и сразу вижу тёмный клубный интерфейс с нижней панелью вкладок и колокольчиком, а не светлую текстовую страницу.
- Как член, на главной я вижу крупную карточку ближайшего мероприятия с обложкой, регламентом, аватарками и кнопкой «Записаться», плюс блок «Недавно сыграли» с медалями топ-3.
- Как член, «Сейчас» и часы не занимают отдельную вкладку: карточка «Сейчас» на главной, часы открываются из неё.

**Acceptance criteria**:

- **AC-1**: Member app по умолчанию ставит `data-theme="dark"` (Emerald / Champagne). Светлая тема остаётся в токенах; переключатель в профиле можно добавить позже. Q25 обновлён: default dark.
- **AC-2**: Все четыре вкладки используют `TabBar` из `@lcc/ui` (иконки lucide Home / Calendar / Trophy / User, активная вкладка Champagne). Нет самодельного `.bottom-nav` с текстом.
- **AC-3**: Вложенные экраны (inbox, my events, announcements, clock, detail) показывают `AppHeader` с «Назад», заголовком и колокольчиком (счётчик непрочитанных, если > 0).
- **AC-4**: S06: секция «Предстоящие» с `EventCard` (cover, regulation/date, AvatarStack, CTA `actions.register` → detail события). Секция «Недавно сыграли» с топ-3 (медали place 1–3) и кнопкой «Все прошедшие» → MyEvents / past. Объявления остаются компактным блоком. Push-баннер и prefs уведомлений **не** на главной (переезд в профиль / inbox).
- **AC-5**: Карточка «Сейчас» остаётся на главной (empty + CTA часы / события) по спеке 0034; не отдельная вкладка.
- **AC-6**: Montserrat как `--lcc-font-ui` виден в собранном web. Строки только `@lcc/i18n`. Typecheck + depcruise green. Без новых `/v1` путей в этом срезе.

## Decision

**Chosen option**: Client-only visual parity. Reuse `@lcc/ui` TabBar / AppHeader / EventCard / Badge; force dark default in `usePlatformTheme` for member app; rebuild Home layout; move prefs/push chrome off Home. No Nest / OpenAPI changes in shell+home.

**Assumed**: Q25 becomes «dark default for member app; light remains available in tokens / later profile toggle». Engineer confirmed 2026-11-30.

**Assumed**: Home `nextEvent` CTA always uses `actions.register` (AC-4). `GET /v1/home` has no `myRegistration`; label accuracy for already-registered members needs a later contract field. Events list uses `openDetail` when status ≠ `published`.

**Implementation skills**: `telegram-miniapps`, `develop` UI guide

## Feature design

### Scope boundaries

| In                                                         | Out                                             |
| ---------------------------------------------------------- | ----------------------------------------------- |
| Dark default member theme                                  | Admin / public site theme change                |
| TabBar + AppHeader wiring                                  | 5th tab «Сейчас» / «Часы»                       |
| Home feed layout (upcoming + recent + now + announcements) | Full S09 / S12 / S15 redesign (next milestones) |
| EventCard footer polish (avatars + CTA row)                | New home API fields (hostName, multi upcoming)  |
| Unread badge on bell                                       | Period filters, seasons                         |

### UX surface

1. Dark Emerald page, Champagne primary CTA.
2. Fixed TabBar with glass/surface and active Champagne.
3. Home header: greeting + membership line + bell.
4. Optional Now card (compact).
5. Section label uppercase muted: upcoming → EventCard with register CTA.
6. Section recent → top-3 medals + «Все прошедшие».
7. Announcements list.
8. Nested routes keep TabBar only on the four root tabs.

### Value sourcing

| Value               | Source                                                |
| ------------------- | ----------------------------------------------------- |
| Theme dark          | `usePlatformTheme` → always `"dark"` for this slice   |
| nextEvent card      | `GET /v1/home` sections.nextEvent                     |
| Cover               | coverFileId → existing coverFromFileId                |
| Register CTA target | navigate Events detail (register flow already on S09) |
| Recent top          | sections.recentResults.top                            |
| Unread              | existing listNotifications unreadCount                |

### Failure & edge cases

- No nextEvent → muted empty copy under upcoming section.
- No recentResults → muted empty.
- Missing cover → empty cover slot (component default).
- Unread 0 → bell without number.

## Build plan

Tracer Bullet: shell theme + TabBar on Home first, then Home feed, then wire other roots.

1. [x] Dark default + TabBar/AppHeader CSS polish (unread badge prop) → **AC-1**, **AC-2**, **AC-3**
2. [x] Home S06 feed rebuild (sections, EventCard CTA register, recent medals, prefs off Home) → **AC-4**, **AC-5**
3. [x] Wire Events / Rating / Profile roots to shared TabBar; i18n; rebuild web; typecheck/depcruise → **AC-2**, **AC-6**

## Consequences

**Positive**: Visible jump toward reference composition without API risk.

**Negative / tradeoffs**: One upcoming card only (API has single nextEvent). Full visual match for S09/S12/S15 needs later milestones. Forcing dark ignores Telegram light scheme until a profile toggle exists.

## Follow-up

- Milestone B: S08 / S09 visual parity (refs 06, 10, 11, 12).
- Milestone C: S12 / S13 / S15 (refs 13, 31, 32, 38).
- Profile theme toggle (light).
- Optional home API: hostName, participantsCount, multi upcoming list.

## Rationale

See [rationale.md](./rationale.md).
