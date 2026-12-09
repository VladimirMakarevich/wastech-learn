# Фаза 01 - ADR-0018 и формат цели

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** -
- **Даёт:** ADR, страница формата, папка `goals/` в описании репозитория, глоссарий

## Цель

Принять решение о новом формате данных и о расширении Sync до кода (design D15, [documentation](../../../../.rules/documentation.md#decisions)).

## Шаги

1. `docs/adr/0018-learning-goals.md` по [шаблону](../../../adr/0000-template.md): контекст (план живёт в чате), решение (D1, D2, D4, D5, D7, D10, D12, D16 и Sync `goals/` как изменение решения ADR-0017), альтернативы, последствия; строка в [adr/README](../../../adr/README.md).
2. В [ADR-0017](../../../adr/0017-app-server-writes-and-git.md) - датированная строка в «Последствиях»: сервер пишет и файлы целей, Sync коммитит и `goals/` - по ADR-0018.
3. `docs/content/goals.md` из [design-format.md](../design-format.md): файлы, модули и их id, задания, фокус, горизонт, что вычисляется; ссылки из [docs/README](../../../README.md) и [repo-layout](../../../content/repo-layout.md) (дерево, «что коммитится»).
4. [glossary](../../../glossary.md): цель, модуль цели, фаза, задание, горизонт, фокус; задание отделено от события `practice` и cram.
5. В FR-318 - ссылка на ADR-0018.

## Затронутые файлы

- `docs/adr/0018-learning-goals.md`, `docs/adr/README.md`, `docs/adr/0017-app-server-writes-and-git.md`
- `docs/content/goals.md`, `docs/content/repo-layout.md`, `docs/README.md`, `docs/glossary.md`, `docs/requirements/fr-content.md`

## Правила

Принятый ADR не переписывается, только датированная строка; документы на русском, дефис вместо тире; лимиты `SIZE-001`.

## Тесты

Кода нет: `npm run lint:docs` (ссылки, якоря, Mermaid, лимиты, глоссарий).

## Приёмка фазы

- [ ] ADR-0018 со статусом `accepted` после согласования владельцем.
- [ ] `npm run lint` зелёный.
