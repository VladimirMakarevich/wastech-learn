# Фаза 06 - MCP

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑
- **Зависит от:** 04, 05
- **Даёт:** `save_translation`, язык в инструментах контента и квиза

## Цель

Чат пишет и спрашивает на любом из двух языков (D7, D12).

## Шаги

1. `save_translation` в `content-tools.ts`; описания `add_cards`, `update_card`, `save_goal`.
2. `schema/mcp/quiz.ts` и `study.ts`: `lang` в `quiz_next`, `reveal`, `record_review`; порядок выбора и обязательность из [design-display](../design-display.md) (D17).
3. `goal_status` возвращает `studyLang`.
4. [mcp-tools](../../../ai/mcp-tools.md): страница весит 18418 байт при пределе 18432, поэтому сначала её делят (например, инструменты повторения - отдельной страницей), затем дополняют.

## Затронутые файлы

- `packages/mcp-server/src/content-tools.ts`, `quiz-tools.ts`
- `packages/content-fs/src/study.ts`, `goal-status.ts`
- `packages/core/src/schema/mcp/quiz.ts`

## Правила

[architecture](../../../../.rules/architecture.md): `quiz_next` не раскрывает ответ ни на одном языке; запись идемпотентна по `requestId` и поддерживает `dryRun`.

## Тесты

Контрактные тесты на копии, включая повтор с тем же `requestId`.

## Приёмка фазы

- [x] AC-F06, AC-F09a, AC-F09b, AC-F10a, AC-F10b, AC-F10e, AC-F11b, AC-F18, AC-F18b, часть AC-F19 о `record_review`.
- [x] `npm run lint` и `npm test` зелёные.
