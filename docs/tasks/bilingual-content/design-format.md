# Формат, проверки и запись - карточки и summary на русском и английском

[⌂ index](index.md) · часть [design.md](design.md)

## Карточка

```md
---
id: 0d1gjcys
type: why
status: active
bloom: understand
grading: self
origin: claude-code
created: 2026-11-25
---

# Why a consumer signals demand

## Question

[Streaming] Why does a consumer signal demand to the producer?

## Answer

So the producer never sends more than the consumer can buffer and process.

## Sources

- [Summary: Diagram](../summary.md#diagram)

## Question@ru

[Streaming] Зачем консюмер сообщает продюсеру demand?

## Answer@ru

Чтобы продюсер не отправил больше, чем консюмер успеет буферизовать и обработать.
```

- **Порядок.** Основные секции как сейчас, затем блок второго языка: `Question@<lang>`, `Answer@<lang>`, `Rubric@<lang>`, `Explanation@<lang>`. Сначала один связный текст, потом другой - так файл читается в VS Code и GitHub.
- **Обязательность.** `Question` и `Answer` - вместе. `Rubric` и `Explanation` второго языка есть тогда же, когда они есть у основного.
- **Общие части.** Front matter, заголовок `#` и `## Sources`. Ключи секций summary одинаковы на обоих языках, поэтому ссылка `../summary.md#…` ведёт к той же секции любого текста.
- **Варианты** берутся из основного вопроса.
- **Хеш** второго текста - та же функция `contentHash` от его вопроса и ответа.

## Тема

```text
content/architecture/backpressure/
├── index.md          # ## Key idea, ## Key idea@ru, ## Pretest, ## Cards
├── summary.md        # основной язык
├── summary.ru.md     # второй язык: та же front matter и те же секции, кроме Open questions
├── materials.md      # общий
└── cards/
```

`summary.<lang>.md` начинается с `# <название темы на втором языке>`. Файл необязателен. Секции `Open questions` в нём нет. `## Key idea@<lang>` стоит сразу после `## Key idea`.

## Цель

```yaml
lang: ru          # язык текста цели, как сейчас
studyLang: en     # необязательно: ru | en - на каком языке повторять карточки цели
```

## Событие журнала

```json
{ "v": 1, "kind": "review", "item": "0d1gjcys:main", "rating": 3, "lang": "ru", "contentHash": "sha256:…" }
```

Остальные поля прежние и здесь опущены. `lang` - `ru`, `en` или `pl`: язык вопроса в момент показа ответа. Его пишет и одноязычная карточка. `contentHash` - хеш текста на этом языке. Строка без `lang` остаётся валидной.

## Bundle

- `CardEntry.translation?`: `lang`, `questionHtml`, `reverseHtml`, `answerHtml`, `rubric`, `explanationHtml`, `contentHash`.
- `TopicMeta.translation?`: `lang`, `title?`, `keyIdeaHtml?`, `summary?`. Поле есть, если есть хотя бы одна из частей; отсутствующей части в нём нет, её подставляет экран. `title` и `summary` есть тогда же, когда есть `summary.<lang>.md`.
- `GoalMeta.studyLang?`.

Все поля необязательные: bundle без вторых текстов побайтно прежний.

## Проверки

| Правило | Уровень | Когда |
| --- | --- | --- |
| `translation-lang` | ошибка | Суффикс `@…` или `summary.<lang>.md` не на втором языке темы или карточки |
| `translation-section` | ошибка | Секция с `@`, которой нет в формате: у карточки - кроме `Question`, `Answer`, `Rubric`, `Explanation` (`Sources@en`, `Qestion@en`), в `index.md` - кроме `Key idea`, в остальных файлах темы - любая; `Open questions` в `summary.<lang>.md` |
| `translation-incomplete` | ошибка | Есть `Question@` без `Answer@` или наоборот; у основного текста есть рубрика или объяснение, а у второго нет; или наоборот |
| `translation-cloze` | ошибка | Номера пропусков cloze в двух вопросах не совпадают |
| `translation-rubric` | ошибка | Разное число пунктов рубрики или отметки `(!)` стоят у разных пунктов |
| `translation-behind` | предупреждение | С последнего коммита изменился только один из двух текстов пары, а в коммите были оба. Пары: карточка (вопрос, ответ, рубрика, объяснение), `Key idea`, секции summary без `Open questions` и front matter |

- Прежние правила о словах, пунктах, рубрике, размере кода и cloze проверяют каждый текст отдельно, лимиты те же.
- **Новый файл.** Git baseline не содержит ни неизменённых, ни новых файлов, а для `translation-behind` это разные случаи: только что созданный `summary.<lang>.md` - не отставший перевод. Поэтому рядом с baseline в `check` передаётся список файлов, которых нет в последнем коммите.
- **После коммита** `translation-behind` молчит: предупреждение видят в ответе инструмента, в редакторе и в `check` до коммита.
- **Список, не находка.** `check` в конце выводит темы не в архиве, где чего-то нет на втором языке: недостающие части (`key idea`, `summary`) и id активных карточек, по строке на тему. Summary без текста в списке нет: переводить нечего. Код выхода от списка не зависит. По нему же работает `learn-translate`.
- **Пресет mdlint, версия 2.** Карточка: 80 строк предупреждение, 120 ошибка; 4096 и 6144 байт. SEC-002 проверяет порядок блока `@<lang>` после `Sources`. Правила `summary.md` распространяются на `summary.*.md`, но без `Open questions`. `LEARN-NO-YESNO` видит `Question@…`. У паспорта цели `studyLang` - `ru` или `en`.

Лимит карточки удвоен по измерению: если добавить второй текст ко всем 50 карточкам, за 40 строк выходят 7, максимум - 60 строк и 2139 байт.

## Запись через MCP

- **`add_cards`**: у карточки необязательное `translation` - `{ lang, question, answer, rubric?, explanation? }`. Обе половины пишутся одной записью.
- **`update_card`**: `fields.translation` - те же поля, все, кроме `lang`, необязательны. Переданные поля заменяются. Первый перевод и `meaningChanged` требуют `question` и `answer`, а рубрику и объяснение - если они есть у основного текста. `translation: null` убирает второй текст.
- **`save_translation`**: `topic`, `lang`, `title?`, `keyIdea?`, `sections?` (по именам шаблона summary, кроме `Open questions`), `cards[]?` (`id`, `question`, `answer`, `rubric?`, `explanation?`, до 20), `requestId`, `dryRun`. Создаёт или дополняет второй текст темы одной проверенной записью. Основной текст не меняет. Новый `summary.<lang>.md` требует `title` и получает остальные секции шаблона.
- **`save_goal`**: `studyLang`, `null` убирает поле. **`goal_status`** его возвращает.
- **Ошибки.** `lang`, который не является вторым языком темы, - `INPUT_INVALID` с полем `lang`: это новый код `input-invalid` в `core`, сейчас его выдаёт только разбор схемы. Карточка из другой темы - `CARD_NOT_FOUND`.
- `create_topic` и `save_summary` не меняются: они пишут основной язык.
