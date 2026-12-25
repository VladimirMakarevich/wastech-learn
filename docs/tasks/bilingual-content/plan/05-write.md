# Фаза 05 - запись

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** 03
- **Даёт:** `translation` в карточках, `saveTranslation`, `studyLang`, сервер

## Цель

Обе половины попадают на диск одной проверенной записью (D8, D12).

## Шаги

1. `schema/mcp/content.ts`: `translation` у карточки и в правке, вход `save_translation`, `studyLang` у цели.
2. `serialize/card.ts`, `serialize/summary.ts`, `serialize/topic.ts`: блок `@<lang>` после `Sources`, `Key idea@<lang>` после `Key idea`.
3. `write/cards.ts`, `write/successor.ts`: перевод при создании и правке; преемник без нового перевода теряет старый; `translation: null` убирает блок.
4. `write/source.ts`: преемник из редактора не получает секции `@`, которые в правке не менялись; ответ сохранения это сообщает.
5. `write/translation.ts`: `saveTranslation` - summary, паспорт и карточки в одной транзакции.
6. `write/goal.ts`: `studyLang`, `null` убирает поле.
7. `edit/editable.ts` и `server/source.ts`: `summary.<lang>.md`, если в bundle есть `translation.summary`.
8. `errors.ts`: код `input-invalid` с полем для проверок, которым нужен контент.

## Затронутые файлы

- `packages/core/src/schema/mcp/content.ts`, `serialize/*.ts`, `edit/editable.ts`, `errors.ts`
- `packages/content-fs/src/write/*.ts`
- `packages/server/src/source.ts`

## Правила

[security](../../../../.rules/security.md): пути внутри `--content`, сервер открывает только названное в bundle. Любая запись сначала проходит обе проверки.

## Тесты

На временной копии: создание, частичная правка, преемник, откат при ошибке; контракт сервера.

## Приёмка фазы

- [ ] Записи из AC-F06, AC-F09a, AC-F10a, AC-F10b, AC-F10e, AC-F11b работают на уровне `content-fs`.
- [ ] AC-F10d, серверная часть AC-F10c.
- [ ] `npm run lint` и `npm test` зелёные.
