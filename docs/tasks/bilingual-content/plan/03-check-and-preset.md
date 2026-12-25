# Фаза 03 - проверки и пресет

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☑
- **Зависит от:** 02
- **Даёт:** Правила `translation-*`, список без второго языка, пресет 2, пробный перевод

## Цель

Плохая пара не проходит, а отсутствие второй половины видно, но не шумит (D10, D11).

## Шаги

1. `check/rules/translation.ts`: пять ошибок из [design-format](../design-format.md#проверки).
2. Правила о словах, пунктах, рубрике, коде и cloze проходят по каждому тексту карточки.
3. `translation-behind` для карточки, `Key idea` и summary. `git-baseline.ts` и `validate-overlay.ts` передают в `check` ещё и список файлов, которых нет в последнем коммите.
4. `CheckResult.withoutSecondLang` (части темы и id карточек), блок в выводе `wastech-learn check`; тексты находок на ru, en, pl.
5. Пресет версии 2: лимиты карточки, `summary.*.md`, `LEARN-NO-YESNO`, `studyLang`; порядок секций `@<lang>`; копии в `templates/content-repo/` и `fixtures/golden/`, исключение - в `fixtures/README.md`; [mdlint-policy](../../../quality/mdlint-policy.md).
6. Пробный перевод: `dotnet/async-await` целиком на временной копии контент-репозитория, прогон `check` и `build`. Проверка промежуточная и оставлена намеренно: ошибку формата после фаз 05-09 исправлять намного дороже. Неудобства - в [questions](../questions.md).

## Затронутые файлы

- `packages/core/src/check/**`, `finding.ts`, `messages/*.ts`
- `packages/core/preset/content.mdlint.jsonc`, `templates/content-repo/wastech-mdlint.config.json`
- `packages/content-fs/src/git-baseline.ts`, `check.ts`, `validate-overlay.ts`
- `fixtures/golden/wastech-mdlint.config.json`, `fixtures/README.md`
- `packages/cli/src/check.ts`, `report.ts`

## Правила

[architecture](../../../../.rules/architecture.md): двухуровневая проверка (ADR-0012). [tone-of-voice](../../../../.rules/tone-of-voice.md): находка говорит, что сделать.

## Тесты

Unit на каждое правило; `translation-behind` на копии с git; CLI на копии.

## Приёмка фазы

- [x] AC-F03 с пресетом 2, AC-F05a, AC-F05b, AC-F05c.
- [x] Пробный перевод проходит `check`; реальный репозиторий не изменён.
- [x] `npm run lint` и `npm test` зелёные.
