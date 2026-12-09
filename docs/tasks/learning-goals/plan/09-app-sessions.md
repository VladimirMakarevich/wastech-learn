# Фаза 09 - повторение по области в приложении

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** 05, 07
- **Даёт:** Сессия и быстрый просмотр модуля и цели, Session end

## Цель

С экрана цели можно повторить модуль или цель и пролистать их карточки (LG-F16-LG-F18).

## Шаги

1. `session/review-session.ts`: `start(mode, scope?)`, область - пути тем из `goalScopeTopics`; режим `full`.
2. `screens/review/review.ts`: область из параметров `/review?goal=<slug>&module=<id>`; `newWaiting` и `startFull` учитывают область.
3. «Повторить модуль» и «Повторить цель» (`r`) на экране цели.
4. Быстрый просмотр: маршрут `goal/:slug/flip` с `?module=`; `flip-model.ts` принимает темы в порядке модулей (`f`).
5. Session end: строка «по цели: N» для цели в фокусе.

## Затронутые файлы

- `packages/app/src/app/session/review-session.ts`, `screens/review/review.ts`, `screens/session-end/*`
- `packages/app/src/app/screens/flip/flip-model.ts`, `flip.ts`, `app.routes.ts`, `screens/goal/*`

## Правила

Оценки пишутся только через `ReviewStore`; быстрый просмотр ничего не пишет (FR-219); лимиты основной очереди те же.

## Тесты

Vitest flip-модели и сессии с областью; e2e - сессия модуля с записью в журнал, пересборка bundle во время сессии, быстрый просмотр без запросов записи, Session end.

## Приёмка фазы

- [ ] AC-F16, AC-F17a (e2e), AC-F18 проходят.
- [ ] `npm run lint`, `npm test`, `npm run build` и `npm run test:e2e` зелёные.
