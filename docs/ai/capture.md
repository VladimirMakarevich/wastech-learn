# Захват темы из ИИ-чатов

Как разговор в чате превращается в файлы темы. Ограничение пользователя: **только подписки, без API-ключей**. Поэтому вся работа ИИ идёт внутри самих чатов. Решение - [ADR-0008](../adr/0008-capture-via-subscription-chats.md).

## Каналы по клиентам

| Клиент | Механизм | Фаза |
| --- | --- | --- |
| Claude Code (CLI, Desktop Code) | Skills `learn-capture`/`learn-import`/`learn-quiz`/`learn-goal`/`learn-glossary`/`learn-translate` + stdio MCP `wastech-learn-mcp` + MCP `wastech-mdlint` + hook | MVP |
| Codex (приложение ChatGPT на десктопе, CLI) | Те же skills из `.agents/skills` + тот же stdio MCP через `.codex/config.toml` контент-репозитория; hook нет - правки через `apply_patch` проверяют только инструменты MCP и `check` | MVP |
| Чаты в браузере (chatgpt.com, Gemini и другие) без MCP | Промпт экспорта → один MD-файл [learning package](learning-package.md) → `inbox/` → `learn-import` в Claude Code | MVP |
| Claude Desktop (чат) | Тот же stdio MCP через `claude_desktop_config.json` | Later |
| claude.ai web/mobile, ChatGPT developer mode | Remote MCP требует сервера в интернете | Вне скоупа ([ADR-0016](../adr/0016-local-only.md)) |
| Любой клиент с MCP Apps | Карточка с кнопками оценки прямо в чате | Later |

## Skills (MVP)

Skills лежат в `wastech-learn/skills/<name>/SKILL.md` и ставятся в контент-репозиторий с фиксацией в `skills-lock.json`. Оформлены по конвенциям `wastech-skills`:

- `name` и длинный `description` со словами «Use when…» и русскими триггерами («разберём тему», «сделай карточки»);
- секции: шаги, «Done when», «What not to do»;
- шаблоны в `templates/` с токенами `{{TOKEN}}`;
- `compatibility` с версиями пакетов.

| Skill | Триггер | Что делает | Done when |
| --- | --- | --- | --- |
| [`learn-capture`](../../skills/learn-capture/SKILL.md) | «разберём тему X», «сохрани тему» | Ведёт цикл [study-process](../learning/study-process.md): глоссарий для новой области → pre-questions → диалог → brain dump → кандидаты → визуал → запись → мини-квиз | Файлы темы записаны, `validate` чистый, мини-квиз пройден |
| [`learn-import`](../../skills/learn-import/SKILL.md) | «импортируй из inbox», файл в `inbox/` | Разбирает learning package, показывает кандидатов на отбор, раскладывает по файлам, валидирует, переносит пакет через `archive_package` | Пакет разложен, исходник перемещён в `inbox/done/` |
| [`learn-quiz`](../../skills/learn-quiz/SKILL.md) | «погоняй меня», «квиз 10 минут» | Квиз по due review items с самооценкой или ИИ-оценкой | Батч пройден, события записаны |
| [`learn-goal`](../../skills/learn-goal/SKILL.md) | «составь план подготовки», «добавь модуль в цель» | Превращает разговор о плане в [цель](../content/goals.md) или дополняет существующую: паспорт, фазы, модули; через `search` отмечает темы «уже есть» и ставит остальные «в план»; черновик правит пользователь, затем `save_goal` с `dryRun` и запись; фокус - только по просьбе | Черновик подтверждён, `save_goal` ответил `written`, назван следующий шаг |
| [`learn-glossary`](../../skills/learn-glossary/SKILL.md) | «собери глоссарий», «добавь в глоссарий» | Черновик из 8-15 терминов и buzzwords с определениями, правка пользователем, `save_terms` в [глоссарий темы](../content/topic-glossary.md); `remember_term` - только по просьбе | `save_terms` ответил `written` |
| [`learn-translate`](../../skills/learn-translate/SKILL.md) | «переведи тему на английский», «что ещё не переведено» | Берёт из `wastech-learn check` список без второго языка, показывает перевод частями, пишет подтверждённое через `save_translation`; основной текст и прогресс не меняются | Всё записанное подтвердил пользователь, `check` без ошибок |
| `learn-fix` | «починим leech» | Разбор fix list | Later |
| `learn-journal` | «рефлексия» | Три вопроса рефлексии → `journal/YYYY-MM.md` | Later |

## Ход `learn-capture`

1. Определить домен, тему, `lang` и `familiarity`. У новой технической темы `lang` - язык разговора (ru или en), у существующей он не меняется. Через `search` проверить, нет ли такой темы. Если есть - дополнять её, а не создавать вторую.
2. **Глоссарий** для `familiarity: new`: 5-12 терминов, после подтверждения - `save_terms` вслед за `create_topic`.
3. **Pre-questions:** 3-5 вопросов, к каждому ответ и уверенность. Ответы сохраняются в `## Pretest`.
4. **Диалог** по правилам [тьютора](tutor-and-grading.md).
5. **Brain dump:** пользователь формулирует TL;DR и ментальную модель. ИИ отмечает пробелы.
6. **Кандидаты:** `search` по дублям → 8-15 кандидатов разных типов с текстом на обоих языках (`translation`) → `add_cards` с `dryRun: true` (валидация) → пользователь видит оба текста, отбирает и правит любой из них → `add_cards` без `dryRun`.
7. **Summary, материалы, визуал:** `save_summary`, `save_materials`, `save_diagram`. В материалы, кроме источников из разговора, идут 1-3 первоисточника для углубления: официальная документация или спецификация, репозиторий проекта, признанный источник. Каждую ссылку агент открывает перед записью; адреса по памяти не пишутся. Последней записью, когда диаграмма уже в summary, `save_translation` добавляет название, ключевую идею и секции на втором языке.
8. **Мини-квиз:** 3 только что созданные карточки через `quiz_next` и `record_review`.
9. Короткий итог: что создано, сколько карточек, сколько времени займёт первое повторение.

Захват в модуль цели: приложение копирует команду `/learn-capture <domain>/<topic> goal=<slug> module=<id>`, и `learn-capture` берёт путь темы из неё, а не придумывает новый: тема с другим slug осталась бы запланированной. Без команды путь запланированной темы берётся из `goal_status`. `create_topic` с `goal` и `module` пишет тему и модуль одной записью; уже существующую тему skill дополняет, а в модуль добавляет через `save_goal` с согласия пользователя.

`learn-quiz` берёт цель или модуль как область `quiz_next`, на «что дальше» отвечает шагами из `goal_status`, а после разбора кейса или устной защиты предлагает отметить задание через `mark_exercise`. Отметка задания - часть плана, а не оценка: карточка из батча, в том числе в `mode: practice`, задание не отмечает.

## Hook и проверки

`.claude/settings.json` контент-репозитория содержит hook `PostToolUse` на `Write|Edit`. Он запускает одну команду, `wastech-learn hook post-tool-use`: она читает JSON события Claude Code из stdin, пропускает файлы вне `content/**` и `goals/**` и проверяет изменённый файл mdlint и `check` по всему репозиторию. В ответ попадают ошибки самого файла и ошибки, которые правка вызвала в других файлах по сравнению с закоммиченным состоянием (например, переименованный заголовок summary ломает якорь в карточке). Ошибки уходят в stderr с кодом `2`, и Claude Code возвращает их агенту; чистый файл и файл вне `content/` и `goals/` дают `0`, а событие или командная строка, которые не удалось прочитать, - `1` (видно человеку, агента не останавливает). Для правки `.mmd` проверяется и SVG рядом: устаревший рендер - тоже находка. MCP-инструменты валидируют и сами, а hook подстраховывает ручные правки, которые ИИ делает через Edit.

```jsonc
// .claude/settings.json
{
  "hooks": {
    "PostToolUse": [
      { "matcher": "Write|Edit", "hooks": [{ "type": "command", "command": "npx --no-install wastech-learn hook post-tool-use --content \"$CLAUDE_PROJECT_DIR\"" }] }
    ]
  }
}
```

## Конфигурация Claude Code в контент-репозитории

Пакеты `@wastech-learn/mcp-server`, `@wastech-learn/cli` и `@wastech-mdlint/mcp-server` стоят в контенте точными devDependencies, поэтому версию фиксирует lockfile, а запуск не ходит в сеть. Пока пакеты фреймворка не опубликованы, devDependencies ссылаются на его папки - `file:../wastech-learn/packages/mcp-server` и `…/cli`; конфигурация ниже от этого не меняется:

```jsonc
// .mcp.json
{
  "mcpServers": {
    "wastech-learn": { "command": "npx", "args": ["--no-install", "wastech-learn-mcp", "--content", "."] },
    "wastech-mdlint": { "command": "npx", "args": ["--no-install", "wastech-mdlint-mcp"] }
  }
}
```

## Конфигурация Codex в контент-репозитории

Codex (в приложении ChatGPT для десктопа и в CLI) запускает тот же stdio-сервер из конфига проекта. Codex читает его, только когда папке выдано доверие: приложение спрашивает об этом при первом открытии.

```toml
# .codex/config.toml
[mcp_servers.wastech-learn]
command = "npx"
args = ["--no-install", "wastech-learn-mcp", "--content", "."]

[mcp_servers.wastech-mdlint]
command = "npx"
args = ["--no-install", "wastech-mdlint-mcp"]
```

Skills Codex берёт из `.agents/skills`. `wastech-learn init` кладёт их туда и в `.claude/skills` и фиксирует в `skills-lock.json` в формате CLI `skills`, поэтому `npx skills add ../wastech-learn/skills --copy` даёт тот же результат; повторный `init` обновляет skills, которые не правили вручную. Skill узнаёт клиента сам и пишет `origin: codex` и `grader: ai:codex`. Hook из `.claude/settings.json` Codex не запускает: он правит файлы через `apply_patch`, и событие у него другое. Поэтому в Codex ручные правки файлов темы проверяются только `check` и `npm run lint`, а запись через инструменты MCP проверяется так же, как в Claude Code.

## Риски

- Лимиты подписки: длинный захват и квиз тратят сообщения. Поэтому квиз идёт батчами по 5-10 карточек, а тексты инструментов короткие (R-04).
- MCP есть только у локальных клиентов (Claude Code, Codex). Для чатов в браузере путь - learning package; remote MCP вне скоупа (R-05, [ADR-0016](../adr/0016-local-only.md)).

## См. также

- [Learning package](learning-package.md) · [MCP-инструменты](mcp-tools.md) · [Тьютор и оценка](tutor-and-grading.md)
- [Требования FR-1xx](../requirements/fr-capture.md)
