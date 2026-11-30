# 0022. Членская карта с QR и проверка на входе (S07, S17)

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Член видит цифровую карту с динамическим QR (BR07: подписанный токен ~60 с, без ПДн, одноразовый для явки). Организатор своего мероприятия на S17 сканирует QR; сервер проверяет подпись, срок, одноразовость, статус членства и запись, ставит явку. Уже есть ручной checkin по номеру; QR путь добавляет `GET /v1/me/card` и `POST /v1/checkin/verify`.

## Requirements

**User stories**:

- Как член, я открываю карту и показываю обновляющийся QR на входе.
- Как организатор мероприятия, я сканирую QR и вижу допущен / не записан / приостановлен, с отметкой явки при успехе.

**Acceptance criteria**:

- **AC-1**: `GET /v1/me/card` (active member): `displayName`, `membershipNumber`, `membershipStatus`, `honorary`, `qrToken`, `expiresAt`, `ttlSeconds` из BR07. Policy `membership.readOwnCard` (owner). Suspended → 403.
- **AC-2**: Токен HMAC (env `CARD_QR_SECRET`), payload без имени/Telegram/номера: opaque `jti` + `mid` (membership UUID) + `exp`. Подпись timing-safe. Клиент обновляет до истечения (poll ~ttl/2).
- **AC-3**: `POST /v1/checkin/verify` body `{ eventId, token }`: `checkin.verify` для eventId; consume jti в Valkey (одноразово); просроченный/битый/повтор → 400 с кодом; suspended membership → результат `suspended` без явки; нет записи → `not_registered`; успех → checkin + `admitted`.
- **AC-4**: Чужой организатор / не-organizer → 403. Admin проходит.
- **AC-5**: Web S07 карта (из профиля/home); S17 сканер (BarcodeDetector если есть + ручной ввод токена); выбор eventId из списка где пользователь organizer/admin. i18n; domain tests sign/verify/consume; typecheck/depcruise green.

## Decision

**Chosen option**: Card token service in `membership` (issue + consume); `POST /v1/checkin/verify` in `events` calling membership then existing `checkIn` by membershipId. No new Nest module.

**Implementation skills**: `nestjs-feature` · `tdd`

## Feature design

### Token

```
lcc1.<base64url(json{jti,mid,exp})>.<base64url(hmac-sha256)>
```

Valkey key `card:qr:used:{jti}` SET NX with TTL leftover; second verify fails.

### Verify outcomes

| code                                         | HTTP | meaning               |
| -------------------------------------------- | ---- | --------------------- |
| admitted                                     | 200  | checked in            |
| already_checked_in                           | 200  | idempotent            |
| not_registered                               | 200  | member ok, no reg     |
| suspended                                    | 200  | membership not active |
| token_invalid / token_expired / token_reused | 400  | bad token             |

## Build plan

1. [x] Domain token + Valkey used-store + CARD_QR_SECRET → **AC-2**
2. [x] GET /v1/me/card + POST /v1/checkin/verify → **AC-1**, **AC-3**, **AC-4**
3. [x] Web S07/S17 + i18n + tests → **AC-5**

## Consequences

**Positive**: UC07 closes; reuses checkin path from feature 15.

**Negative / tradeoffs**: Camera depends on BarcodeDetector; paste fallback always available.

## Follow-up

- [ ] Feature 20: suspended immediately invalidates card reads and verify

## Rationale

See [rationale.md](./rationale.md).
