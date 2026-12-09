# Фаза 02 - модель и bundle целей

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑
- **Зависит от:** 01
- **Даёт:** Схемы, парсер, `ContentModel.goals`, `GoalMeta`, чтение `goals/`, фикстура

## Цель

Цели входят в модель и bundle так же, как темы; репозиторий без целей ничего не замечает (design D1-D4, D10, LG-N02).

## Шаги

1. `fixtures/goals/` - четыре цели из [acceptance-criteria.md](../acceptance-criteria.md) и тестовый помощник, который кладёт их и канонический пресет во временную копию golden. Golden не меняется ([fixtures](../../../../fixtures/README.md)).
2. `core/src/schema/front-matter.ts`: схема паспорта (`title`, `lang`, `status`, `focus?`, `created`, `horizon?`, `origin`, `phases[]` с `id`, `title`, `parallel?`) и модуля (`phase`, `status`, `topics[]` - путь или `{ path, title }`).
3. `core/src/parse/goals.ts`: паспорт и модули `modules/NN-<id>.md` (порядок и id из имени), секции `Why`, `Ready when`, `Rhythm`, `Modules`, `Outcome`, `Exercises`; задания `- [ ]` и `- [x] … (YYYY-MM-DD)`. Ошибка схемы - находка разбора с файлом и полем. `ContentModel.goals` в `model.ts`, вызов из `parseContent`.
4. `core/src/bundle/types.ts`: `GoalMeta` (паспорт, фазы, `whyHtml`, `readyWhenHtml`, `rhythmHtml`, модули с id, порядком, `outcomeHtml`, темами с флагом «захвачена», заданиями, `file`) и необязательное `goals` в `ContentBundle`; `bundle/compile.ts` - HTML через тот же санитайзер. Типы - в `core/src/browser.ts`.
5. `content-fs`: `goals/**/*.md` в `repo.ts` и `workspace.ts`; изменения `goals/` пересобирают bundle (`watch.ts`).

## Затронутые файлы

- `packages/core/src/schema/front-matter.ts`, `parse/goals.ts`, `model.ts`, `bundle/types.ts`, `bundle/compile.ts`, `browser.ts`
- `packages/content-fs/src/repo.ts`, `workspace.ts`, `watch.ts`
- `fixtures/goals/**`, тестовый помощник копии

## Правила

Zod на границе, без `any` и enum; `core` без Node API; bundle остаётся версии 1; Markdown не хранит состояние повторений ([architecture](../../../../.rules/architecture.md)).

## Тесты

Unit разбора и компилятора; на копии - модель и bundle с целями; golden без `goals/` - bundle прежний.

## Приёмка фазы

- [x] AC-F01, AC-F02, AC-F03, AC-F04, AC-F05b, AC-N02 проходят.
- [x] `npm run lint` и `npm test` зелёные.
