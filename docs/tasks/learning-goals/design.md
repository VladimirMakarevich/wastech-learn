# Дизайн - цели подготовки и экран Roadmap

[⌂ index](index.md) · реализует [requirements.md](requirements.md) · формат и определения - [design-format.md](design-format.md)

## Обзор

Срез через существующие пакеты, без нового: `core` - схемы, парсер, bundle и `check` целей; `session` - чистый расчёт прогресса, фокус и сессия по области; `content-fs` - чтение и запись `goals/`, Sync; `server`, `mcp-server`, `cli`, skills и `app` - тонкие хосты. Журнал не меняется.

## Ключевые решения

| # | Решение | Почему | Отвергнуто |
| --- | --- | --- | --- |
| D1 | Папка `goals/<slug>/` в корне контент-репозитория. Sync коммитит и её (новая область `goal` в `GIT_AREAS`, `SYNC_AREAS`, `classifyPath`, pathspec Sync, сообщение коммита); hook проверяет записи агента в `goals/` | Цель - не домен: `content/<x>/<y>/index.md` - тема для парсера и пресета; без Sync отметки остались бы незакоммиченными | `content/_goals/` с исключениями в парсере и пресете |
| D2 | Паспорт `index.md` и файл на модуль `modules/NN-<id>.md`; порядок - `NN`, id - slug | Как тема и карточки: лимиты mdlint (LG-N04), понятный diff; id переживает перестановку | Один файл на цель; поле `order` рядом с `NN` |
| D3 | Модуль-черновик (`status: draft`) показан приглушённым в конце своей фазы и не входит в покрытие, шаг, фокус и сессию | «Черновик» - свойство модуля, не фазы | Фаза `draft` |
| D4 | «Захвачена» = тема с этим путём есть в модели. Считает одна функция `session` над узким портом тем, для модели (MCP) и bundle (app); компилятор кладёт флаг в `GoalMeta` для экрана | Запланированная тема становится захваченной без правки цели; одно правило для обоих хостов | Флаг в файле; расчёт только в компиляторе |
| D5 | Фокус - `focus: true` в паспорте (LG-Q2) | Квиз MCP и приложение вводят новые карточки одинаково (`session/ports.ts`), значит фокус - в репозитории | Браузер (не видит MCP); `learn.config.json` (сервер не пишет конфиг) |
| D6 | Фокус меняет только сортировку в `ordered()`: сначала темы цели в фокусе в порядке модулей и `topics`, затем как сейчас. `buildQueue` не меняется | srs берёт новые в порядке `cards`, его задаёт хост; лимиты по доменам те же | Флаг в `buildQueue`; лимит цели |
| D7 | Прогресс - `session/src/goal.ts` над узким портом цели и тем, с адаптерами модели и bundle (как `ordered()`), и над `ReplayState` srs. R на дату - `retrievabilityAt(scheduler, item, at)` в srs: `Scheduler.retrievability` над `ItemState.memory`, карточкой планировщика как есть (LG-Q18) | Один чистый расчёт для app и MCP (LG-N01); у экранов есть `ReplayState`, а полей `ItemState` для R мало: FSRS-7 хранит ещё быстрый след памяти | Расчёт при сборке bundle (журнала там нет, [ADR-0015](../../adr/0015-session-package.md)); `LogState` |
| D8 | Шаги и правила на случай ошибки - [определения](design-format.md#определения), одна функция для Roadmap, Home и `goal_status` | Одно правило везде (LG-F09) | Правило в хосте |
| D9 | Сессия по области: `SessionState.scope` - пути тем; `SessionDeck` знает тему карточки; `dayQueue` строит полную очередь и сужает её при старте и при каждом `refresh` | Область переживает правку и pull; карточка, добавленная в тему во время сессии, попадает в неё; лимиты и siblings - по домену и дню, как у `quiz_next` | id карточек на старте (теряются при `refresh`) |
| D10 | Схема файла цели - находка разбора, она останавливает сборку, как у темы. Ошибки между файлами - правила `check` (`goal-phase-unknown`, `goal-module-duplicate`, `goal-module-unlisted`, `goal-module-link-missing`, `goal-focus-multiple`, `goal-focus-inactive` в `RULE_IDS`); bundle собирается по правилам на случай ошибки. Запланированные темы - сводка `CheckResult`, не находка | Опечатка в цели не останавливает повторение; `Severity` остаётся `error \| warning` | Всё - находки разбора; важность `info` |
| D11 | Задание адресуется позицией и текстом; текст не совпал - `exercise-changed`, ничего не записано | У заданий нет id; чужую правку файла ловит `applyWrite` | id у заданий |
| D12 | Сервер: `POST /api/goals/:slug/exercise` и `POST /api/goals/:slug/focus` через `contentWrite`; коды в `CONTENT_WRITE_FAILURE_CODES`; только файлы целей из bundle; смена фокуса - оба паспорта одной записью | Граница и очередь записи [ADR-0017](../../adr/0017-app-server-writes-and-git.md) | `PUT /api/source` для целей (out-of-scope) |
| D13 | MCP: `save_goal`, `mark_exercise`, `goal_status`; `create_topic` с `goal` и `module`; `goal` и `module` в `quizScopeSchema` пересекаются с доменом, темой и тегом. Правила - [формат](design-format.md#запись-через-mcp). `inScope` в `content-fs` берёт темы области из той же функции `session` | Захват в модуль атомарен (LG-F21); одно правило области | Два вызова; своя копия правила |
| D14 | Skill `skills/learn-goal` (английский), ставится `wastech-learn init`; `learn-capture` понимает команду захвата из приложения; `learn-quiz` - область и `mark_exercise` | [ADR-0008](../../adr/0008-capture-via-subscription-chats.md), [ADR-0009](../../adr/0009-ai-suggests-user-confirms.md) | Цель в приложении |
| D15 | ADR-0018 «Цели обучения в контент-репозитории»: формат, вычисляемый прогресс, фокус, запись сервером файлов целей и Sync `goals/` - это изменение решения ADR-0017; в ADR-0017 - датированная строка со ссылкой | Новый формат и граница сервера - решение до кода | Только строка в ADR-0017 |
| D16 | Термины: «задание» (`## Exercises`, `mark_exercise`) вместо «практики»; «Повторить модуль» - обычная сессия | `practice` уже значит событие журнала, cram и `mode: practice` квиза ([glossary](../../glossary.md)) | «Практика», `mark_practice` |

## Пакеты и модули

| Пакет | Что меняется |
| --- | --- |
| `core` | `schema/front-matter.ts`, `parse/goals.ts`, `model.ts`, `bundle/types.ts` (`GoalMeta?`, версия 1), `bundle/compile.ts`, `check/rules/goals.ts`, `finding.ts`, `errors.ts`, `schema/app.ts` (области git, тела, коды), `schema/mcp/`, `browser.ts`, `messages/`, `preset/content.mdlint.jsonc` |
| `srs` | `retrievabilityAt` и `ItemState.memory` в `replay.ts` (`snapshot` без `memory`), `StudyCalendar.day` в `day.ts` |
| `session` | `goal.ts` (прогресс, шаги, темы области), `ports.ts` (`ordered` с фокусом), `deck.ts`, `engine.ts` (`scope`) |
| `content-fs` | `repo.ts`, `workspace.ts`, `watch.ts` (`goals/**/*.md`), `git/status.ts`, `git/sync.ts`, `git/message.ts`, `write/goal.ts`, `write/topic.ts`, `study.ts` |
| `server`, `mcp-server`, `cli` | маршруты целей; `save_goal`, `mark_exercise`, `goal_status`; блок «Цели» в `check` и `goals/` в `hook.ts` |
| `app` | `screens/goals/`, `screens/goal/` (`goal-model.ts`), маршруты, `flip`, `review`, `home`, `topic`, `session-end`, `session/review-session.ts`, `data/write-api.ts`, боковая панель, словари |
| прочее | `skills/learn-goal/`, `learn-capture`, `learn-quiz`; `templates/content-repo/`; фикстура `fixtures/goals/` |

Границы из [.rules/architecture.md](../../../.rules/architecture.md) не меняются: `session` и `srs` чистые, хосты тонкие.

## Интерфейс

Экран цели в языке [DESIGN.md](../../../DESIGN.md): фазы - inset-grouped списки, точка памяти на тему (memory luminance; «ещё не повторялась» - контур, как сейчас; запланированная - пунктирное кольцо), панель модуля справа, в узком окне - под списком. Основной акцент один - «Повторить модуль». Клавиши: `↑`/`↓` - модули, `r` - повторить, `f` - быстрый просмотр, `Shift+E` - VS Code. В ru подпись желаемой retention на Stats («Цель:») меняется на «Целевое удержание», чтобы не спорить с «Целями». Тексты спокойные; перед приёмкой - ревью skill `impeccable` в обеих темах.

## Крайние случаи

- **Тема в нескольких модулях** - в R цели учитывается один раз; на Topic видны все модули.
- **Пункт задания изменили в VS Code, пока открыт экран** - `exercise-changed`, экран берёт свежий bundle.
- **Цель удалили, пока открыт экран** - `goal-not-found`, экран предлагает вернуться к списку.

## Тесты

- `core`: разбор, правила и правила на случай ошибки на копии golden с фикстурой целей; golden без целей - bundle прежний (LG-N02).
- `session`: прогресс, прогноз и шаги с фиксированным `now`; fast-check - прогноз не выше R сегодня; порядок с фокусом одинаков для модели и bundle; `refresh` сохраняет область.
- `content-fs`: запись целей, Sync с `goals/`, `save_goal` и `create_topic` с модулем на копии - идемпотентность и `dryRun`.
- `server` - `app.request()`; `app` - модели в Vitest; e2e - Roadmap, задания, фокус и Home, сессия модуля.

## Схема

```mermaid
flowchart LR
  F["goals/*.md"] --> P["core: parse, check, bundle"]
  T["content/**"] --> P
  P --> B["bundle: GoalMeta"]
  L["reviews/*.jsonl"] --> S["session: goal, ordered, scope"]
  B --> S
  S --> A["app: Roadmap, Home, Topic"]
  S --> M["mcp: quiz, goal_status"]
  A -->|"exercise, focus"| W["content-fs: write/goal"]
  M -->|"save_goal, mark_exercise"| W
  W --> F
```
