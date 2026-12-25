# Фаза 07 - skills

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑
- **Зависит от:** 06
- **Даёт:** `learn-translate`, два языка в захвате, импорте, квизе и цели

## Цель

Агент фиксирует оба языка сам, а пользователь видит оба до записи (D13, D14).

## Шаги

1. `learn-capture`: основной язык новой темы - язык разговора; кандидат с двумя текстами в `templates/candidates.md`; `add_cards` с `translation`; `save_translation` с названием, ключевой идеей и секциями - последней записью, когда диаграмма уже вставлена в summary.
2. `learn-import`: второй текст готовит skill, пакет не меняется.
3. `learn-quiz`: язык цели, иначе язык разговора; `reveal` и `record_review` получают язык из ответа `quiz_next`; второй текст по просьбе.
4. `learn-goal`: спросить `studyLang`, если событие на другом языке.
5. `skills/learn-translate/`: взять карточки и части тем из списка `wastech-learn check`, показать перевод частями, записать подтверждённое через `save_translation`. Смысл не меняется, термины остаются в оригинале.
6. `templates/content-repo/AGENTS.md`, [capture](../../../ai/capture.md), [tutor-and-grading](../../../ai/tutor-and-grading.md), [learning-package](../../../ai/learning-package.md).

## Затронутые файлы

- `skills/learn-*/SKILL.md`, `skills/learn-capture/templates/candidates.md`
- `skills/learn-translate/`
- `templates/content-repo/AGENTS.md`

## Правила

Skills пишутся на английском. [values](../../../../.rules/values-and-philosophy.md): решает человек, «сохранить всё» не предлагается.

## Тесты

Существующие тесты установки skills с новым именем в списке. Поведение в чате проверяет приёмка фазы 11.

## Приёмка фазы

- [x] `init` ставит `learn-translate` в копию контент-репозитория.
- [x] `npm run lint` и `npm test` зелёные.
