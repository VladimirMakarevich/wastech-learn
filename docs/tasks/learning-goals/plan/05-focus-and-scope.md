# Фаза 05 - фокус и сессия по области

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** 04
- **Даёт:** `ordered()` с фокусом, `scope` в состоянии сессии

## Цель

Цель в фокусе меняет только порядок новых карточек, одинаково в MCP и приложении; сессия по области остаётся ею при любой пересборке (design D6, D9).

## Шаги

1. `packages/session/src/ports.ts`: `ordered()` получает цели; темы цели в фокусе (правило на случай ошибки из фазы 03) идут первыми в порядке модулей и `topics`, остальное - как сейчас. `toQueueCards(model)` и `bundleQueueCards(bundle)` передают цели одинаково.
2. `packages/session/src/deck.ts`: `Pick` включает цели; колода знает тему каждой карточки.
3. `packages/session/src/engine.ts`: `SessionStart.scope` и `SessionState.scope` - пути тем; `dayQueue` строит полную очередь и сужает её по темам - при старте и в `refresh`.
4. `buildQueue` в `srs` не меняется.

## Затронутые файлы

- `packages/session/src/ports.ts`, `deck.ts`, `engine.ts`
- `packages/session/test/ports.test.ts`, `engine.test.ts`

## Правила

Replay и состояние items не зависят от порядка карточек (ADR-0003, NFR-04); лимиты по доменам ([backlog](../../../scheduling/backlog.md)).

## Тесты

Порядок новых с фокусом и без; лимиты, due и replay совпадают; один порядок для модели и bundle на копии; сессия с областью - только записи её тем в порядке полной очереди; `refresh` с новой колодой сохраняет область и берёт новую карточку темы области.

## Приёмка фазы

- [ ] AC-F17a (unit), AC-F17b, AC-F19a, AC-F19b проходят.
- [ ] `npm run lint` и `npm test` зелёные.
