# Фаза 06 - запись целей, маршруты и Sync

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑
- **Зависит от:** 02
- **Даёт:** Отметка заданий и фокус, маршруты `/api/goals`, Sync и правила для `goals/`

## Цель

Приложение отмечает задания и меняет фокус с проверкой до записи, а Sync отправляет эти правки вместе с оценками (design D1, D11, D12, LG-F13, LG-F19).

## Шаги

1. `packages/content-fs/src/write/goal.ts`: `setExercise(workspace, { goal, module, index, text, done })` - иначе `exercise-changed`; дата - сегодня в зоне конфига. `setFocus(workspace, { goal, focus })` - паспорт и прежний паспорт одной записью. Всё через `applyWrite`.
2. `core`: коды `exercise-changed`, `goal-not-found`, `module-not-found` в `errors.ts` и `CONTENT_WRITE_FAILURE_CODES` (`schema/app.ts`), схемы тел, сообщения ru, en, pl.
3. `packages/server/src/content-routes.ts`: `POST /api/goals/:slug/exercise` и `POST /api/goals/:slug/focus` через `contentWrite`, только цели из bundle.
4. Sync: область `goal` в `GIT_AREAS` и `SYNC_AREAS` (`core/src/schema/app.ts`), `classifyPath` (`content-fs/src/git/status.ts`), pathspec в `git/sync.ts`, сообщение в `git/message.ts`.
5. `packages/app/src/app/data/write-api.ts`: `setExercise`, `setFocus`.
6. [.rules/architecture.md](../../../../.rules/architecture.md), [.rules/security.md](../../../../.rules/security.md), [sync](../../../architecture/sync.md), панель синхронизации в [screens](../../../ux/screens.md).

## Затронутые файлы

- `packages/content-fs/src/write/goal.ts`, `git/status.ts`, `git/sync.ts`, `git/message.ts`, `index.ts`
- `packages/core/src/errors.ts`, `schema/app.ts`, `messages/*.ts`
- `packages/server/src/content-routes.ts`, `packages/app/src/app/data/write-api.ts`

## Правила

Запись только через `content-fs` с проверкой, сервер на `127.0.0.1`, только файлы из bundle ([ADR-0017](../../../adr/0017-app-server-writes-and-git.md), ADR-0018); журнал не трогается.

## Тесты

На копии: отметка и снятие, дата в зоне, `exercise-changed`, фокус двумя паспортами атомарно, сбой транзакции через подмену `TransactionFs`; Sync на копии с git - файл цели в коммите; контракт - пути вне bundle, `Origin`, схема тела, 409.

## Приёмка фазы

- [x] AC-F13a (контракт), AC-F13b, AC-F13c, AC-F19c (приложение), AC-N06a (маршруты) проходят.
- [x] `npm run lint` и `npm test` зелёные.
