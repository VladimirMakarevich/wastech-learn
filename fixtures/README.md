# Фикстуры тестов

## `golden/` - копия golden sample

Копия golden sample из приватного репозитория `wastech-learn-content`: 3 темы, 30 карточек, языки en, ru и pl. На ней работают golden-тесты разбора, `check` и `build`, а также CLI-тесты на временной копии.

- **Что входит:** `content/`, `learn.config.json`, `wastech-mdlint.config.json`.
- **Чего нет намеренно:** `learn.local.json` - тест проверяет, что без него имя устройства берётся из hostname; `reviews/` - журналы тесты строят сами во временной папке.
- **Источник:** `wastech-learn-content`, коммит `c4722c8`. Исключение - `wastech-mdlint.config.json`: это канонический шаблон `templates/content-repo/wastech-mdlint.config.json`, скопированный в фазе 03 целей (2026-12-09) раньше, чем контент-репозиторий получил правила целей. Пока контент-репозиторий не закоммитит ту же копию пресета, при обновлении golden этот файл сохраняется: во второй команде ниже его не копируют, а после неё кладут копию `templates/content-repo/wastech-mdlint.config.json`. После коммита в контент-репозитории golden снова обновляется целиком.

Копия не правится руками. Ошибка в golden исправляется в `wastech-learn-content` отдельным коммитом, затем копия обновляется целиком:

```bash
rm -rf fixtures/golden && mkdir -p fixtures/golden
```

```bash
cp -r ../wastech-learn-content/content ../wastech-learn-content/learn.config.json ../wastech-learn-content/wastech-mdlint.config.json fixtures/golden/
```

После обновления - `npm test`. Если изменился снимок bundle, его пересобирают осознанно (`npx vitest run -u`) и проверяют diff перед коммитом. Новый коммит источника записывается в этот файл.

## `goals/` - тестовые цели обучения

Четыре цели для тестов целей ([learning-goals](../docs/tasks/learning-goals/acceptance-criteria.md)): `interview-prep` (активная, в фокусе, с горизонтом и фазами `start`, `core`, параллельной `weekly`; модуль-черновик `ai-systems`; запланированные темы `architecture/capacity-estimation` и `architecture/evals`), `polish-b1` (активная, без фокуса и горизонта), `old-exam` (`done`) и `archived-plan` (`archived`). Темы целей - темы golden.

- **Почему отдельно от golden:** golden - байтовая копия контент-репозитория, а цель в фокусе в нём изменила бы порядок новых карточек во всех тестах.
- **Как используется:** тестовый помощник `goalsCopy` кладёт `goals/` во временную копию golden и заменяет её `wastech-mdlint.config.json` каноническим пресетом `packages/core/preset/content.mdlint.jsonc`. Ни golden, ни эта папка тестами не меняются. Это проверяет и сам прогон: `scripts/fixtures-guard.mjs` - общий global setup Vitest и Playwright - сравнивает хеши файлов `fixtures/` до и после (кроме мусора редакторов: `.DS_Store`, `*.swp`) и роняет `npm test` или `npm run test:e2e` со списком изменённых путей, если тест записал в оригиналы.
- **Правка:** фикстура пишется здесь, руками; изменение, которое ломает критерий приёмки спеки, правится вместе с ним.

## `glossary/` - тестовые глоссарии тем

Оверлей поверх копии golden: `content/architecture/backpressure/glossary.md` (en, четыре термина, один со ссылкой на карточку `0d1gjcys`, один buzzword) и `content/dotnet/async-await/glossary.md` (ru, три термина). Формат - [глоссарий темы](../docs/content/topic-glossary.md).

- **Почему отдельно от golden:** golden - байтовая копия контент-репозитория, а глоссариев в нём пока нет.
- **Как используется:** тестовый помощник `glossaryCopy` кладёт оверлей поверх временной копии golden; e2e кладёт его в свою копию в `global-setup.ts`. Тесты в оригиналы не пишут, это проверяет тот же `scripts/fixtures-guard.mjs`.
- **Правка:** руками здесь; `check` на копии с оверлеем должен оставаться без находок.

## `bilingual/` - темы на двух языках

Оверлей поверх копии golden для спеки [bilingual-content](../docs/tasks/bilingual-content/acceptance-criteria.md). Формат - [карточки](../docs/content/cards.md#второй-язык) и [файлы темы](../docs/content/topic-files.md).

- `architecture/backpressure` (en): `summary.ru.md`, `Key idea@ru`, русский текст у `0d1gjcys` (why) и `1rd53181` (scenario с рубрикой); остальные карточки без перевода.
- `dotnet/async-await` (ru): английский текст у `c0a0v9nh` (cloze) и `dsz616wb` (`reversed`), `summary.en.md` нет.
- Цели `english-interview` (`lang: ru`, `studyLang: en`) и `team-talk` (без `studyLang`) - обе не в фокусе, с одним и тем же модулем из этих двух тем.
- **Почему отдельно от golden:** golden - байтовая копия контент-репозитория, и снимок bundle без второго языка должен оставаться прежним.
- **Как используется:** тестовый помощник `bilingualCopy` кладёт оверлей поверх временной копии golden. Файлы `index.md` и карточек - копии golden с добавленными секциями `@<lang>`, поэтому после обновления golden их сверяют с ним.
- **Правка:** руками здесь; `check` на копии с оверлеем должен оставаться без находок.
