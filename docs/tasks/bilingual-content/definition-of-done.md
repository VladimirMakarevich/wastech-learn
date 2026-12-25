# Definition of done - карточки и summary на русском и английском

[⌂ index](index.md) · критерии - [acceptance-criteria.md](acceptance-criteria.md)

## Базовые ворота проекта

Действуют для каждой фазы, которая меняет код:

- [ ] `npm run lint` и `npm test` зелёные; `npm run build` и `npm run test:e2e` зелёные, если менялось приложение.
- [ ] Логика вышла вместе с тестами, тесты детерминированы, `fixtures/` после прогона не изменены.
- [ ] Комментарии объясняют «почему»; нет `any`, enum и default export; входы разбирает схема из `core`.
- [ ] `/code-review` после фазы, замечания исправлены.
- [ ] Коммит, push и PR - только по отдельной просьбе владельца, без строк об агенте.

## Ворота этой задачи

- [ ] ADR-0020 принят **до** первого кода; ADR-0011 получил `status: superseded`.
- [ ] Все автоматические критерии проходят (AC-F08 ждёт первого реального пакета и задачу не держит), новые сценарии входят в `npm run test:e2e`.
- [ ] Контент golden не правился, снимок bundle без оверлея прежний. В golden обновлена только `wastech-mdlint.config.json` - копия шаблона с пресетом 2, исключение записано в [fixtures/README](../../../fixtures/README.md).
- [ ] Обе копии пресета (`packages/core/preset/`, `templates/content-repo/`) - версия 2; пресет реального контент-репозитория обновлён, `check` не сообщает о расхождении.
- [ ] Skill `learn-translate` и обновлённые skills установлены в контент-репозиторий, `skills-lock.json` обновлён.
- [ ] Границы пакетов не ослаблены, `srs` не менялся, новых зависимостей нет, бюджет `initial` не превышен.
- [ ] Вид переключателя и второго текста просмотрен по [DESIGN.md](../../../DESIGN.md) в тёмной и светлой темах.
- [ ] Список «Без второго языка» в реальном контенте пуст, переводы подтверждены владельцем.
- [ ] Владелец прошёл сессию цели на английском и захватил одну новую тему на двух языках.
- [ ] Всё из [out-of-scope.md](out-of-scope.md) осталось вне задачи; блокирующих вопросов нет.

## Документы, которые двигаются вместе с кодом

- [ ] FR-507 переформулирован; добавлены FR-511 (язык показа и второй текст) и FR-512 (захват и перевод на двух языках); статусы доведены до `done`.
- [ ] [Q-06](../../risks-and-questions.md) закрыт ссылкой на ADR-0020; [roadmap](../../roadmap.md) не называет переводы будущей работой.
- [ ] [multilang](../../content/multilang.md), [cards](../../content/cards.md), [topic-files](../../content/topic-files.md), [goals](../../content/goals.md), [review-log](../../content/review-log.md).
- [ ] [mdlint-policy](../../quality/mdlint-policy.md), [mcp-tools](../../ai/mcp-tools.md), [capture](../../ai/capture.md), [learning-package](../../ai/learning-package.md), [tutor-and-grading](../../ai/tutor-and-grading.md).
- [ ] [screens](../../ux/screens.md), [interaction](../../ux/interaction.md) (клавиша `l`), [components](../../architecture/components.md), [glossary](../../glossary.md) (основной и второй язык).
- [ ] `templates/content-repo/AGENTS.md`, [fixtures/README](../../../fixtures/README.md).

## Приёмка

- [ ] Владелец сверил результат с [happy-path.md](happy-path.md).
