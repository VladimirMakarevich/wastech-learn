# Фаза 03 - проверки и пресет

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** 02
- **Даёт:** Правила `translation-*`, список без второго языка, пресет 2, пробный перевод

## Цель

Плохая пара не проходит, а отсутствие второй половины видно, но не шумит (D10, D11).

## Шаги

1. `check/rules/translation.ts`: четыре ошибки из [design-format](../design-format.md#проверки).
2. Правила о словах, пунктах, рубрике, коде и cloze проходят по каждому тексту карточки.
3. `translation-behind` на существующем baseline из git.
4. `CheckResult.withoutSecondLang`, строка в выводе `wastech-learn check`; тексты находок на ru, en, pl.
5. Пресет версии 2: лимиты карточки, `summary.*.md`, `LEARN-NO-YESNO`, `studyLang`; копия в `templates/content-repo/`; [mdlint-policy](../../../quality/mdlint-policy.md).
6. Пробный перевод: `dotnet/async-await` целиком на временной копии контент-репозитория, прогон `check` и `build`. Проверка промежуточная и оставлена намеренно: ошибку формата после фаз 05-09 исправлять намного дороже. Неудобства - в [questions](../questions.md).

## Затронутые файлы

- `packages/core/src/check/**`, `finding.ts`, `messages/*.ts`
- `packages/core/preset/content.mdlint.jsonc`, `templates/content-repo/wastech-mdlint.config.json`
- `packages/cli/src/check.ts`

## Правила

[architecture](../../../../.rules/architecture.md): двухуровневая проверка (ADR-0012). [tone-of-voice](../../../../.rules/tone-of-voice.md): находка говорит, что сделать.

## Тесты

Unit на каждое правило; `translation-behind` на копии с git; CLI на копии.

## Приёмка фазы

- [ ] AC-F05a, AC-F05b, AC-F05c.
- [ ] Пробный перевод проходит `check`; реальный репозиторий не изменён.
- [ ] `npm run lint` и `npm test` зелёные.
