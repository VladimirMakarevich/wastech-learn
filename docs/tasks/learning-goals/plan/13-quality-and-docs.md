# Фаза 13 - качество, приёмка и документы

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑ (шаг 4 - AC-N03 у владельца, в handoff)
- **Зависит от:** 08, 09, 12
- **Даёт:** Доступность, сеть, бюджет, ревью дизайна, замер, документы

## Цель

Закрыть качества и [definition-of-done.md](../definition-of-done.md): всё доступно, быстро, без сети и описано.

## Шаги

1. e2e: клавиатура и axe в обеих темах, 360 px, аудит сети на экранах целей; `fixtures/` после тестов не изменены.
2. `npm run build`: экраны целей - отдельные чанки, `initial` в бюджете.
3. Ревью skill `impeccable` экранов «Цели», Roadmap, строки на Home и бейджа на Topic в тёмной и светлой темах; исправления или записи в [questions.md](../questions.md).
4. Владелец: замер AC-N03 на реальном репозитории, медианы - в журнал спеки.
5. Документы: [screens](../../../ux/screens.md) (экраны целей; cram позже - «Тренировка»), [interaction](../../../ux/interaction.md), [components](../../../architecture/components.md), [data-flows](../../../architecture/data-flows.md); FR - `done`; `index.md` спеки - `done` и итог в журнале.

## Затронутые файлы

- `packages/app/e2e/*`, страницы `docs/` из шага 5, `docs/tasks/learning-goals/index.md`

## Правила

Документы двигаются вместе с кодом ([documentation](../../../../.rules/documentation.md)); прототип не меняется.

## Тесты

Весь набор: `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.

## Приёмка фазы

- [ ] AC-N05, AC-N06b, AC-N07, AC-N08 и AC-F24 проходят, замер AC-N03 - у владельца, в handoff.
- [ ] Все пункты [definition-of-done.md](../definition-of-done.md) отмечены. Открыты пункты владельца (замер AC-N03, пробная и реальная цель FDE, `init` в контент-репозитории, FR-118) и статус `done` в `index.md` спеки.
