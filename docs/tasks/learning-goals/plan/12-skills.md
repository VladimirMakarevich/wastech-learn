# Фаза 12 - skills и реальная цель

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑ (шаг 4 - у владельца, в handoff)
- **Зависит от:** 11
- **Даёт:** `learn-goal`, правки `learn-capture` и `learn-quiz`, шаблон, цель FDE через skill

## Цель

Цель рождается в разговоре, человек подтверждает черновик, захват и квиз знают о цели (design D14, [ADR-0009](../../../adr/0009-ai-suggests-user-confirms.md)).

## Шаги

1. `skills/learn-goal/SKILL.md` (английский): язык, горизонт, фазы; `search` по существующим темам; черновик с пометками «уже есть» и «в план»; правки; `save_goal` с `dryRun`, затем запись; дополнение цели; фокус.
2. `skills/learn-capture/SKILL.md`: команда `/learn-capture <domain>/<topic> goal=<slug> module=<id>` ([формат](../design-format.md#запись-через-mcp)) - `create_topic` с целью и модулем. `skills/learn-quiz/SKILL.md`: область цели или модуля; после разбора или защиты - предложить `mark_exercise`; «что дальше» - `goal_status`. `mode: practice` и задания не смешиваются.
3. `templates/content-repo/AGENTS.md`: `goals/` и `learn-goal`; [capture](../../../ai/capture.md).
4. С владельцем в реальном репозитории: `wastech-learn init` обновляет skills и `skills-lock.json`; `AGENTS.md` и пресет - вручную (`init` не перезаписывает); пробная цель FDE дополняется или пересоздаётся через `learn-goal`, `check` без ошибок.

## Затронутые файлы

- `skills/learn-goal/SKILL.md`, `skills/learn-capture/SKILL.md`, `skills/learn-quiz/SKILL.md`
- `templates/content-repo/AGENTS.md`, `docs/ai/capture.md`

## Правила

Skills на английском; ИИ предлагает, человек подтверждает; без ключей и вызовов моделей из кода ([security](../../../../.rules/security.md)).

## Тесты

Тесты установки skills (`content-fs/setup`) видят `learn-goal`; ручная приёмка на реальном репозитории.

## Приёмка фазы

- [ ] Цель FDE в реальном репозитории дополнена через `learn-goal` и проходит `check` (владелец) - перенесено в handoff владельца.
- [x] `npm run lint` и `npm test` зелёные.
