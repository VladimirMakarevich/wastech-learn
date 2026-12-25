# Фаза 09 - Topic, быстрый просмотр и Cards

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** 05, 08
- **Даёт:** Переключение на остальных экранах, вкладка редактора

## Цель

Тот же выбор языка работает везде, где виден текст темы или карточки.

## Шаги

1. `screens/topic/`: сегмент и `l`; название, ключевая идея, summary; прокрутка по прежнему якорю.
2. Редактор темы: вкладка второго summary, если файл есть.
3. `screens/flip/`: сегмент и `l`; `studyLang` в просмотре по цели.
4. `screens/browser/`: сегмент в панели карточки.
5. Название темы на выбранном языке - только на её экране; списки остаются на основном языке.

## Затронутые файлы

- `packages/app/src/app/screens/topic/*`, `screens/flip/*`, `screens/browser/*`
- `packages/app/src/app/edit/source-editor.ts`
- `packages/app/e2e/topic.spec.ts`, `flip.spec.ts`, `browser.spec.ts`, `edit.spec.ts`

## Правила

[coding-style](../../../../.rules/coding-style.md): общий выбор языка в одном месте, экраны его не повторяют.

## Тесты

E2e по экрану; unit моделей, если в них появилась логика.

## Приёмка фазы

- [ ] AC-F10c, AC-F16, AC-F17, часть AC-F11 о быстром просмотре.
- [ ] `npm run lint` и `npm test` зелёные. `npm run build` и `npm run test:e2e` - тоже.
