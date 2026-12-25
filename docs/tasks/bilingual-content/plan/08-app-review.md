# Фаза 08 - Review

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** 04
- **Даёт:** Выбор языка, переключение, второй текст

## Цель

Сессия идёт на нужном языке, а после ответа виден второй ([design-display](../design-display.md)).

## Шаги

1. `prefs/preferences.ts`: `studyLang` и `secondText`.
2. `session/review-session.ts`: выбор на карточке в сессии по цели со сбросом на следующей, язык в момент показа ответа, передача в `rate`.
3. `screens/review/`: сегмент `RU | EN`, клавиша `l`, блок второго текста, `lang` у каждого текста; рубрика без сброса отметок; ключевая идея в боковой панели на языке вопроса.
4. Подписи в `i18n/ru.ts`, `en.ts`, `pl.ts`; [screens](../../../ux/screens.md), [interaction](../../../ux/interaction.md).
5. Оверлей `fixtures/bilingual/` в e2e-копии.

## Затронутые файлы

- `packages/app/src/app/prefs/preferences.ts`, `session/review-session.ts`
- `packages/app/src/app/screens/review/*`, `i18n/*.ts`
- `packages/app/e2e/review.spec.ts`, `global-setup.ts`

## Правила

[DESIGN.md](../../../../DESIGN.md): существующие токены и `wl-segmented`. [architecture](../../../../.rules/architecture.md): приложение читает только bundle.

## Тесты

E2e: сессия цели, обычная сессия, переключение, второй текст, карточка без перевода.

## Приёмка фазы

- [ ] Сессионная часть AC-F12, AC-F13, AC-F14, AC-F14b, AC-F15, AC-F19, сессионная часть AC-F11.
- [ ] До ответа второго текста нет в DOM.
- [ ] `npm run lint` и `npm test` зелёные. `npm run build` и `npm run test:e2e` - тоже.
