# Rationale: 0040 Evening stats

## Context

Реф 08 показывает 2×2 метрики плюс тяжёлые графики. После S09 (0038) и share cards (0039) базовые числа логичный Tracer Bullet. VPS и тренажёры по-прежнему parked.

## Options considered

### Option 1: Client-only from standings WDL

**Pros**: No API change.
**Cons**: Нет белые:чёрные и firstTimers; «партии» только оценка.

### Option 2: Enrich standings in tournaments (chosen)

**Pros**: Владелец партий считает честно; один GET уже есть на S09.
**Cons**: Чуть тяжелее standings.

### Option 3: Full analytics with histogram

**Pros**: Полный реф.
**Cons**: Нужны снимки рейтинга до события и UI charts; не Tracer Bullet.

## Rationale

Option 2 закрывает 2×2 сетку. First-timer через «нет других опубликованных турниров» честно Assumed без импорта `rating`.
