# Definition of done - цели подготовки и экран Roadmap

[⌂ index](index.md) · критерии - [acceptance-criteria.md](acceptance-criteria.md)

## Базовые ворота проекта

Те же, что в [DoD вехи M2](../m2-core/definition-of-done.md): `npm run lint` и `npm test` зелёные, логика с тестами, тесты детерминированы, комментарии объясняют «почему», точные версии, Conventional Commits на английском без строк об агенте и только после «да» владельца, `/code-review` после каждой фазы. Приложение меняется, поэтому `npm run build` и `npm run test:e2e` тоже зелёные. Ворота действуют для каждой фазы плана.

## Ворота этой задачи

- [x] ADR-0018 «Цели обучения в контент-репозитории» (design D15) принят **до** первого кода, который читает или пишет `goals/`; он фиксирует и расширение Sync на `goals/`. В [ADR-0017](../../adr/0017-app-server-writes-and-git.md) - датированная строка со ссылкой, сам ADR не переписан.
- [x] Все автоматические критерии из [acceptance-criteria.md](acceptance-criteria.md) проходят; новые сценарии входят в `npm run test:e2e`.
- [x] Замер AC-N03 на реальном контент-репозитории выполнен (агентом по поручению владельца); медианы записаны в журнал изменений спеки.
- [x] Фикстура целей лежит в `fixtures/goals/`, golden не правился руками ([fixtures](../../../fixtures/README.md)); после тестов `fixtures/` не изменены.
- [x] Пресет mdlint (`packages/core/preset/content.mdlint.jsonc` и `templates/content-repo/wastech-mdlint.config.json`) знает `goals/**/*.md`: include, FM-001, SEC-001, SIZE-001 по строкам и байтам.
- [x] Пробная цель FDE, написанная вручную после фазы 03, проходит `check` и `build` в реальном контент-репозитории; неудобства формата разобраны в [questions.md](questions.md) до фазы 06. Проверено на временной копии контент-репозитория (фаза 03); реальный репозиторий - цель `goals/fde-interview`, `check` и сборка bundle проходят 2026-12-25.
- [x] Skill `learn-goal` установлен в контент-репозиторий через `wastech-learn init`, `skills-lock.json` обновлён; пресет и `AGENTS.md` реального репозитория обновлены вручную (`init` не перезаписывает файлы). У владельца, в handoff. Принято владельцем 2026-12-25.
- [x] Реальная цель FDE создана или дополнена через `learn-goal` и проходит `check` (приёмка владельца). У владельца, в handoff. Принято владельцем 2026-12-25.
- [x] Ни в одном `package.json` нет новых зависимостей; бюджет `initial` в `angular.json` не превышен (около 692 KB при предупреждающем бюджете 900 KB, LG-Q31).
- [x] Границы пакетов не ослаблены: `eslint.config.js` не менялся ради импорта; `core`, `srs` и `session` без Node API; `buildQueue` не менялся (design D6). `eslint.config.js` в фазе 13 только добавил запрет именованного импорта `z` из `zod` в `core` (LG-Q31).
- [x] Экраны «Цели» и Roadmap, строка на Home и бейдж на Topic прошли ревью дизайна по [DESIGN.md](../../../DESIGN.md) (skill `impeccable`) в тёмной и светлой темах; замечания исправлены или записаны в [questions.md](questions.md).
- [x] Прототип `prototypes/desktop-ui` не изменён.

## Документы и правила, которые двигаются вместе с кодом

- [x] Требования проекта: FR-118…FR-120, FR-220, FR-221, FR-318, FR-319, FR-413 - `done` в фазе, которая их реализует; сценарий J-10. Все `done`; FR-118 принят владельцем 2026-12-25.
- [x] Новая страница `docs/content/goals.md` - формат цели; ссылки из [docs/README](../../README.md) и [repo-layout](../../content/repo-layout.md) (папка `goals/`, «что коммитится»); [mdlint-policy](../../quality/mdlint-policy.md) - пресет для целей.
- [x] [.rules/architecture.md](../../../.rules/architecture.md) и [.rules/security.md](../../../.rules/security.md): сервер пишет и файлы целей из bundle, Sync коммитит и `goals/`.
- [x] [sync](../../architecture/sync.md), [screens](../../ux/screens.md) (панель синхронизации с `goals/`, «Цели», Roadmap, Home, Topic; cram позже - «Тренировка», не «Повторить»), [interaction](../../ux/interaction.md) (клавиши и тексты).
- [x] [mcp-tools](../../ai/mcp-tools.md): `save_goal`, `mark_exercise`, `goal_status`, `create_topic` с `goal` и `module`, область `goal` и `module`, коды ошибок; [capture](../../ai/capture.md): цель из разговора и команда захвата.
- [x] [components](../../architecture/components.md) и [data-flows](../../architecture/data-flows.md): новые модули и потоки.
- [x] [glossary](../../glossary.md): цель, модуль цели, фаза, задание, горизонт, фокус; «задание» отделено от события `practice` и cram.
- [x] `templates/content-repo/AGENTS.md` - про `goals/` и skill `learn-goal`.
- [x] `index.md` спеки: статус `done`, журнал изменений актуален.
