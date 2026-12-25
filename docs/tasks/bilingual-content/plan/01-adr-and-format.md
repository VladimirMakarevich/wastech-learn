# Фаза 01 - ADR и формат

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** -
- **Даёт:** ADR-0020, страницы формата, требования, закрытый Q-06

## Цель

Решение записано до кода ([D1-D15](../design.md)).

## Шаги

1. ADR-0020 по [шаблону](../../../adr/0000-template.md): двуязычные темы ru/en, секции `@<lang>`, `summary.<lang>.md`, `studyLang`, `lang` в событии. Повторяет то, что остаётся в силе из ADR-0011.
2. ADR-0011 - `status: superseded` со ссылкой; таблица в [adr/README](../../../adr/README.md).
3. [cards](../../../content/cards.md), [topic-files](../../../content/topic-files.md), [multilang](../../../content/multilang.md), [goals](../../../content/goals.md), [review-log](../../../content/review-log.md) - формат из [design-format](../design-format.md).
4. FR-507 переформулирован; FR-511 (язык показа, переключение, второй текст) и FR-512 (захват, импорт и перевод на двух языках) - `accepted`; строка в сводке решений [требований](../../../requirements/README.md).
5. Q-06 закрыт ссылкой на ADR-0020; [roadmap](../../../roadmap.md); [glossary](../../../glossary.md) - основной и второй язык.

## Затронутые файлы

- `docs/adr/0020-bilingual-topics.md`, `docs/adr/0011-language-per-topic.md`, `docs/content/*.md`, `docs/requirements/*.md`

## Правила

[documentation](../../../../.rules/documentation.md): принятый ADR не переписывается, id не переиспользуются, лимиты размера страниц.

## Тесты

Нет: меняются только документы.

## Приёмка фазы

- [ ] `npm run lint:docs` без ошибок.
- [ ] Владелец принял ADR-0020.
