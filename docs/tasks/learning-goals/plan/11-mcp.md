# Фаза 11 - инструменты MCP

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑
- **Зависит от:** 04, 05, 10
- **Даёт:** `save_goal`, `mark_exercise`, `goal_status`, `create_topic` с модулем, область квиза

## Цель

Цель создаётся, дополняется и используется из чата с теми же гарантиями, что темы (design D13, LG-F20-LG-F23).

## Шаги

1. `core/src/schema/mcp/content.ts`: `mark_exercise`; `create_topic` с необязательными `goal` и `module`. `schema/mcp/quiz.ts`: `goal` и `module` в `quizScopeSchema` (`module` только с `goal`), вход `goal_status`.
2. `content-fs/src/write/topic.ts`: `createTopic` с `goal` и `module` - тема и модуль одной записью, путь дописывается, только если его нет.
3. `content-fs/src/study.ts`: `inScope` по цели и модулю через `goalScopeTopics`, пересечение с доменом, темой и тегом; `goalStatus` через `goalProgress` над `ReplayState`.
4. `mcp-server`: `content-tools.ts` (`save_goal`, `mark_exercise`), `quiz-tools.ts` (`goal_status`); коды `GOAL_NOT_FOUND`, `MODULE_NOT_FOUND`, `EXERCISE_CHANGED`.
5. [mcp-tools](../../../ai/mcp-tools.md): инструменты, вход и выход `goal_status`, коды ошибок.

## Затронутые файлы

- `packages/core/src/schema/mcp/content.ts`, `quiz.ts`, `index.ts`
- `packages/content-fs/src/write/topic.ts`, `study.ts`
- `packages/mcp-server/src/content-tools.ts`, `quiz-tools.ts`, `docs/ai/mcp-tools.md`

## Правила

Пути внутри `--content`; `quiz_next` не отдаёт ответ ([mcp-tools](../../../ai/mcp-tools.md), [architecture](../../../../.rules/architecture.md)).

## Тесты

На копии: захват в модуль и атомарность, `mark_exercise` и `EXERCISE_CHANGED`, `goal_status`, квиз по модулю и пересечение с доменом, `GOAL_NOT_FOUND`, `INPUT_INVALID`, символическая ссылка `goals/` наружу.

## Приёмка фазы

- [x] AC-F21, AC-F22, AC-F23, AC-N06a (MCP) проходят.
- [x] `npm run lint` и `npm test` зелёные.
