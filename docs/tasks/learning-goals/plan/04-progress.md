# Фаза 04 - прогресс цели

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑
- **Зависит от:** 02
- **Даёт:** `retrievabilityAt`, `session/goal.ts`: покрытие, R, прогноз, шаги, темы области

## Цель

Один чистый расчёт прогресса для приложения и MCP по [определениям](../design-format.md#определения): ничего не хранится, одинаковые входы - одинаковый результат (design D4, D7, D8, LG-N01).

## Шаги

1. `packages/srs/src/replay.ts`: `retrievabilityAt(scheduler, item: ItemState, at: Date)` - `Scheduler.retrievability` над `ItemState.memory`, карточкой планировщика как есть (LG-Q18: полей `ItemState` для FSRS-7 мало); `snapshot` без `memory`; экспорт из `srs`.
2. `packages/session/src/goal.ts`: узкий порт цели и тем с адаптерами из модели (MCP) и bundle (app), как у `ordered()`. `goalProgress(goal, topics, replayState, scheduler, config, now)` → по темам, модулям и цели: покрытие, R, «N новых», прогноз на начало дня горизонта (`srs/day.ts`), шаги основной и параллельной линии.
3. `goalScopeTopics(goal, module?)` - пути тем области (только активные модули); им пользуются сессия (05), быстрый просмотр (09) и `inScope` (11).
4. Экспорт из `packages/session/src/index.ts`.

## Затронутые файлы

- `packages/srs/src/replay.ts`, `packages/srs/src/index.ts`
- `packages/session/src/goal.ts`, `packages/session/src/index.ts`
- `packages/session/test/goal.test.ts`, `packages/srs/test/replay.test.ts`

## Правила

`srs` и `session` чистые: без Node API, время - вход ([architecture](../../../../.rules/architecture.md)); детерминизм (NFR-04).

## Тесты

Синтетический журнал и фиксированный `now`: покрытие, R, suspend и архив, «новые», общие темы, прогноз и его отсутствие, шаги до и после захвата и отметок; fast-check - прогноз не выше R на `now`; два прогона побайтно равны.

## Приёмка фазы

- [x] AC-F06, AC-F07, AC-F08a, AC-F08b, AC-F09, AC-N01 проходят.
- [x] `npm run lint` и `npm test` зелёные.
