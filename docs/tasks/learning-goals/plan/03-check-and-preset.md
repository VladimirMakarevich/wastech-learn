# Фаза 03 - проверка, пресет и hook

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑
- **Зависит от:** 02
- **Даёт:** Правила `check` и правила на случай ошибки, блок «Цели», пресет, hook, пробная цель FDE

## Цель

Ошибки между файлами цели видны в `check`, но не останавливают повторение; агент не запишет сломанную цель; формат проверен на реальном плане (design D10, LG-F05).

## Шаги

1. `core/src/check/rules/goals.ts`: `goal-phase-unknown`, `goal-module-duplicate` (одинаковые `NN` или id), `goal-module-unlisted`, `goal-module-link-missing`, `goal-focus-multiple` - ошибки; `goal-focus-inactive` - предупреждение. Id в `RULE_IDS` (`finding.ts`), подключение в `check/check.ts`, сообщения ru, en, pl.
2. Правила на случай ошибки ([определения](../design-format.md#определения)) - в одной функции `core`, которую вызывают компилятор и расчёт прогресса.
3. `CheckResult` - сводка запланированных тем по целям; `cli/src/check.ts` и `report.ts` - блок «Цели», код выхода от него не зависит.
4. `cli/src/hook.ts`: файлы в `goals/` проверяются, как в `content/`.
5. Пресет `packages/core/preset/content.mdlint.jsonc` и `templates/content-repo/wastech-mdlint.config.json`: `goals/**/*.md` в include, FM-001, SEC-001 (`Why`, `Ready when`, `Modules`; `Outcome`, `Exercises`), SIZE-001 (паспорт 60/90 строк и 4/6 KB, модуль 40/60 строк и 3/4,5 KB); [mdlint-policy](../../../quality/mdlint-policy.md).
6. С владельцем: вручную написать пробную цель FDE в реальном контент-репозитории (пресет обновить копированием канонического), `wastech-learn check` и `build`; неудобства формата - в [questions.md](../questions.md) до фазы 06.

## Затронутые файлы

- `packages/core/src/check/rules/goals.ts`, `check/check.ts`, `finding.ts`, `messages/*.ts`
- `packages/cli/src/check.ts`, `report.ts`, `hook.ts`
- `packages/core/preset/content.mdlint.jsonc`, `templates/content-repo/wastech-mdlint.config.json`, `docs/quality/mdlint-policy.md`

## Правила

Две ступени проверки ([ADR-0012](../../../adr/0012-two-tier-validation.md)); тексты спокойные ([tone-of-voice](../../../../.rules/tone-of-voice.md)).

## Тесты

Каждое правило и правило на случай ошибки на испорченной копии; CLI `check` - блок и код выхода 0; hook - блокировка ошибки схемы в `goals/`; превышение лимита - `SIZE-001`.

## Приёмка фазы

- [x] AC-F05a, AC-F05c, AC-F05d, AC-N04 проходят; пробная цель FDE проходит `check`. По указанию владельца проверено на временной копии контент-репозитория; копия пресета и цель в реальном репозитории - шаг владельца в handoff.
- [x] `npm run lint` и `npm test` зелёные.
