# Фаза 02 - модель и bundle

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** 01
- **Даёт:** Разбор второго текста, хеши, bundle, поиск, `shownLang`, фикстура

## Цель

Второй текст входит в модель и bundle; контент без него ничего не замечает (D1-D5, D7).

## Шаги

1. `fixtures/bilingual/` по [критериям](../acceptance-criteria.md), тестовый помощник `bilingualCopy`, раздел в `fixtures/README.md`.
2. `study/lang.ts`: `STUDY_LANGS`, `secondLang(lang, domain)`, `shownLang`.
3. `parse/content.ts`, `model.ts`: `Card.translation` из секций `@<lang>` с собственным `contentHash`; `Topic.translation` из `summary.<lang>.md` и `Key idea@<lang>`, каждая часть отдельно (D16). `promptMarkdown` и `revealFor` принимают язык.
4. `schema/front-matter.ts`: `studyLang` в паспорте цели.
5. `bundle/types.ts`, `bundle/compile.ts`: необязательные `translation` и `studyLang`; HTML через тот же санитайзер; экспорт в `browser.ts`.
6. `search/search.ts`: слова второго текста в том же документе индекса, сниппет на основном языке.

## Затронутые файлы

- `packages/core/src/study/lang.ts`, `study/prompt.ts`, `parse/content.ts`, `model.ts`
- `packages/core/src/bundle/*.ts`, `search/search.ts`, `schema/front-matter.ts`
- `fixtures/bilingual/**`

## Правила

[architecture](../../../../.rules/architecture.md): `core` без Node API; `id` стабилен; входы разбирает Zod.

## Тесты

Unit: разбор, хеши, `shownLang` таблицей, поиск. Golden-снимок не пересобирается.

## Приёмка фазы

- [ ] AC-F01, AC-F02, AC-F21, AC-L1.
- [ ] Снимок bundle golden не изменился (AC-F03, AC-N02).
- [ ] `npm run lint` и `npm test` зелёные.
