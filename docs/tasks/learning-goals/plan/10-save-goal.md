# Фаза 10 - запись `save_goal`

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑
- **Зависит от:** 03, 06
- **Даёт:** Создание и дополнение цели по правилам слияния

## Цель

Цель создаётся и дополняется одной проверенной записью, ничего лишнего не трогая ([правила](../design-format.md#запись-через-mcp), design D13).

## Шаги

1. `core/src/schema/mcp/content.ts`: вход `save_goal` - поля паспорта, `focus`, модули по id (`NN`, `title`, `phase`, `status`, `outcome`, `addTopics`, `removeTopics`, `addExercises`), `requestId`, `dryRun`; в `MUTATING_TOOLS`.
2. `content-fs/src/write/goal.ts`: `saveGoal` - новый паспорт и модули с `## Modules`; у существующих - замена переданного, дописывание тем и заданий, удаление тем из `removeTopics`; отметки и неназванные модули не трогаются; `focus: true` снимает прежний фокус в той же записи. Всё через `applyWrite`.

## Затронутые файлы

- `packages/core/src/schema/mcp/content.ts`, `schema/mcp/index.ts`
- `packages/content-fs/src/write/goal.ts`, `packages/content-fs/test/save-goal.test.ts`

## Правила

Мутирующая запись идемпотентна по `requestId`, поддерживает `dryRun`, проходит обе ступени проверки ([ADR-0012](../../../adr/0012-two-tier-validation.md)).

## Тесты

На копии: создание, `dryRun`, повтор `requestId`, слияние по каждому полю, отметки и чужие модули байт в байт прежние, фокус с двумя паспортами, ошибка схемы во входе.

## Приёмка фазы

- [x] AC-F19c (`save_goal`), AC-F20a, AC-F20b проходят.
- [x] `npm run lint` и `npm test` зелёные.
