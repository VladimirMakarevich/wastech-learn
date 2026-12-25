# Фаза 04 - сессия и журнал

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** 02
- **Даёт:** `lang` в событии, хеш по языку, «изменена» по двум текстам

## Цель

Журнал знает язык ответа, а расписание о нём не знает (D5, D6).

## Шаги

1. `schema/event.ts`: необязательное `lang`, `v` остаётся 1.
2. `session/event.ts`, `engine.ts`: `lang` в выборе оценки, `contentHash` текста на этом языке.
3. `session/deck.ts`: хеши обоих текстов. `isChanged` и `changedSince` в приложении - через одну функцию: хеша последнего ответа нет среди текущих.
4. [review-log](../../../content/review-log.md) сверен с кодом.

## Затронутые файлы

- `packages/core/src/schema/event.ts`
- `packages/session/src/event.ts`, `engine.ts`, `deck.ts`
- `packages/app/src/app/data/library.ts`, `data/snapshot.ts`

## Правила

[architecture](../../../../.rules/architecture.md): журнал только дополняется, replay детерминирован, `srs` не меняется.

## Тесты

Unit: события и «изменена». Property: журнал с `lang` и без него даёт одно состояние.

## Приёмка фазы

- [ ] AC-F04, AC-F20, AC-N01, часть AC-F19 о событии.
- [ ] `npm run lint` и `npm test` зелёные.
