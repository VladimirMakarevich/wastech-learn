# Фаза 07 - экраны «Цели» и Roadmap

[⌂ plan](index.md) · [спека](../index.md)

- **Статус:** ☐
- **Зависит от:** 04
- **Даёт:** Список целей и экран цели только для чтения

## Цель

Цель видна в приложении: модули по фазам, точки памяти, прогресс и шаги (LG-F10-LG-F12).

## Шаги

1. `screens/goal/goal-model.ts` - чистая модель на signals над `goalProgress` и `LibrarySnapshot` (`ReplayState`): выбранный модуль, группы фаз, черновики в конце фазы, тексты шагов и прогноза.
2. `screens/goals/` - активные, затем черновики, остальные за «Показать ещё N»; пустой экран - строка о том, как создать цель в Claude Code.
3. `screens/goal/` - шапка с шагами и раскрываемыми «Зачем», «Когда готов», ритмом; фазы как inset-grouped списки; `ui/memory-point` - вариант «запланирована» (пунктирное кольцо); панель модуля, в узком окне - под списком.
4. Переходы: тема → Topic; «Скопировать команду захвата» в формате из [design-format.md](../design-format.md#запись-через-mcp); `Shift+E` - `vscode://` файла (`shell/vscode.ts`); `↑`/`↓`.
5. Маршруты `goals` и `goal/:slug` (лениво), `shell/titles.ts`, пункт «Цели» в боковой панели, ключи ru, en, pl; ru-подпись retention на Stats - «Целевое удержание».

## Затронутые файлы

- `packages/app/src/app/screens/goals/*`, `screens/goal/*`, `ui/memory-point.ts`
- `packages/app/src/app/app.routes.ts`, `app.html`, `shell/titles.ts`, `i18n/{ru,en,pl}.ts`

## Правила

Приложение читает только bundle и `ReviewStore`; без новых зависимостей; вид по [DESIGN.md](../../../../DESIGN.md); тексты без давления ([values](../../../../.rules/values-and-philosophy.md)).

## Тесты

Vitest модели (группы, черновики, выбор, шаги, тексты); e2e на копии - список, экран цели, панель, переходы, копирование команды.

## Приёмка фазы

- [ ] AC-F10, AC-F11, AC-F12 проходят.
- [ ] `npm run lint`, `npm test`, `npm run build` и `npm run test:e2e` зелёные.
