import { cliRu } from "./cli-ru.js";
import type { MessageKey } from "./en.js";
import type { Message } from "./types.js";

export const ru: Readonly<Record<MessageKey, Message>> = {
  "finding.front-matter-missing": "Нет front matter: начни файл с блока ---",
  "finding.front-matter-yaml":
    "Front matter - не валидный YAML: исправь синтаксис",
  "finding.front-matter-schema":
    "Поле front matter {field} отсутствует или неверно",
  "finding.section-missing": "Нет секции ## {section}: добавь её",
  "finding.topic-file-missing":
    "В теме нет {name}: добавь его рядом с index.md",
  "finding.topic-missing":
    "Карточка вне темы: content/{topic}/index.md нет или он неверен",
  "finding.goal-missing":
    "Модуль вне цели: goals/{goal}/index.md нет или он неверен",
  "finding.goal-phase-unknown":
    "Фазы {phase} нет среди фаз цели: добавь её в index.md или поменяй фазу модуля",
  "finding.goal-module-duplicate":
    "У {other} тот же номер или id: переименуй один из двух файлов",
  "finding.goal-module-unlisted":
    "Модуля нет в ## Modules в {index}: добавь ссылку на него",
  "finding.goal-module-link-missing":
    "{link} в ## Modules не ведёт к файлу: поправь ссылку или добавь модуль",
  "finding.goal-focus-multiple":
    "В фокусе уже {goal}: оставь focus: true у одной активной цели",
  "finding.goal-focus-inactive":
    "focus действует только у активной цели, а у этой статус {status}: убери его или сделай цель активной",
  "finding.term-row-invalid":
    "Строка не читается как термин: ячейка {cell} пустая или неизвестная",
  "finding.term-duplicate":
    "Этот термин уже есть в строке {line}: оставь одну строку",
  "finding.term-card-unknown":
    "{id} - не карточка этой темы: исправь ссылку или очисти ячейку Card",
  "finding.term-definition-long": {
    count: "count",
    one: "В определении {count} слово, лимит {limit}",
    few: "В определении {count} слова, лимит {limit}",
    many: "В определении {count} слов, лимит {limit}",
    other: "В определении {count} слова, лимит {limit}",
  },
  "finding.question-words": {
    count: "count",
    one: "Вопрос {count} слово, для {type} не больше {limit}",
    few: "Вопрос {count} слова, для {type} не больше {limit}",
    many: "Вопрос {count} слов, для {type} не больше {limit}",
    other: "Вопрос {count} слова, для {type} не больше {limit}",
  },
  "finding.answer-words": {
    count: "count",
    one: "Ответ {count} слово, для {type} не больше {limit}",
    few: "Ответ {count} слова, для {type} не больше {limit}",
    many: "Ответ {count} слов, для {type} не больше {limit}",
    other: "Ответ {count} слова, для {type} не больше {limit}",
  },
  "finding.answer-points": {
    count: "count",
    one: "В ответе {count} пункт, для {type} не больше {limit}",
    few: "В ответе {count} пункта, для {type} не больше {limit}",
    many: "В ответе {count} пунктов, для {type} не больше {limit}",
    other: "В ответе {count} пункта, для {type} не больше {limit}",
  },
  "finding.rubric-missing": "Карточке {type} нужна секция ## Rubric",
  "finding.rubric-items": {
    count: "count",
    one: "В рубрике {count} пункт, не больше {limit}",
    few: "В рубрике {count} пункта, не больше {limit}",
    many: "В рубрике {count} пунктов, не больше {limit}",
    other: "В рубрике {count} пункта, не больше {limit}",
  },
  "finding.rubric-required":
    "В рубрике нет обязательного пункта: отметь хотя бы один знаком (!)",
  "finding.code-lines": {
    count: "count",
    one: "В блоке кода {count} строка, не больше {limit}",
    few: "В блоке кода {count} строки, не больше {limit}",
    many: "В блоке кода {count} строк, не больше {limit}",
    other: "В блоке кода {count} строки, не больше {limit}",
  },
  "finding.code-width": {
    count: "count",
    one: "Строка кода - {count} символ, не больше {limit}",
    few: "Строка кода - {count} символа, не больше {limit}",
    many: "Строка кода - {count} символов, не больше {limit}",
    other: "Строка кода - {count} символа, не больше {limit}",
  },
  "finding.cloze-gaps":
    "Cloze {variant} скрывает фрагментов: {count}; оставь один на вариант",
  "finding.cloze-variants": {
    count: "count",
    one: "У cloze-карточки {count} вариант, нужно от 1 до {limit}",
    few: "У cloze-карточки {count} варианта, нужно от 1 до {limit}",
    many: "У cloze-карточки {count} вариантов, нужно от 1 до {limit}",
    other: "У cloze-карточки {count} варианта, нужно от 1 до {limit}",
  },
  "finding.cloze-unclosed": {
    count: "count",
    one: "{count} пропуск cloze не закрыт }}: закрой его",
    few: "{count} пропуска cloze не закрыты }}: закрой их",
    many: "{count} пропусков cloze не закрыты }}: закрой их",
    other: "{count} пропуска cloze не закрыты }}: закрой их",
  },
  "finding.vocab-lang-pair": "Карточке vocab нужен langPair во front matter",
  "finding.vocab-example":
    "В ответе нет примера предложения: добавь его курсивом",
  "finding.id-unique": "id {id} уже есть в {other}",
  "finding.diagram-svg-missing":
    "Рядом с источником нет SVG: запусти wastech-learn render",
  "finding.diagram-stale":
    "SVG старше, чем {source}: запусти wastech-learn render",
  "finding.summary-link":
    "В Sources нет ссылки на секцию ../summary.md#: добавь её",
  "finding.active-edit":
    "{section} активной карточки изменён на {percent}%: если смысл другой, переведи её в retired и заведи новую",
  "finding.translation-lang":
    "@{lang} здесь не второй язык: ru идёт в паре с en, у тем lang-* пары нет",
  "finding.translation-section":
    "Секции ## {section} во втором тексте не бывает: переименуй её или убери",
  "finding.translation-incomplete":
    "В двух текстах разные части: нет ## {section}, добавь её или убери парную",
  "finding.translation-cloze":
    "Пропуски cloze не такие, как в основном вопросе: используй {expected}",
  "finding.translation-rubric":
    "Рубрики не совпадают: нужно одинаковое число пунктов и (!) у тех же пунктов",
  "finding.translation-behind":
    "После последнего коммита изменился только текст на {changed}, а на {behind} - нет: проверь, что смысл один",
  "finding.card-id-changed":
    "id остаётся {id}: под ним хранится история повторений карточки",
  "finding.preset-invalid":
    "Это не валидный конфиг wastech-mdlint: скопируй пресет из CLI",
  "finding.preset-drift":
    "Правило пресета {rule} (№{position}) пропало или изменилось: верни его из пресета CLI",

  "finding.diagram-render":
    "Mermaid не смог отрисовать этот источник: {detail}",
  "finding.package-card":
    "У кандидата {card} нет поля {field} или оно неверно: исправь его в пакете",
  "finding.package-material":
    "В строке материалов нет поля {field} или оно неверно: исправь строку таблицы",
  "finding.package-term":
    "В строке глоссария нет поля {field} или оно неверно: исправь строку таблицы",
  "finding.package-summary-section":
    "Секции summary {section} нет в шаблоне: переименуй её или убери",
  "count.files": {
    count: "count",
    one: "{count} файл",
    few: "{count} файла",
    many: "{count} файлов",
    other: "{count} файла",
  },
  "count.errors": {
    count: "count",
    one: "{count} ошибка",
    few: "{count} ошибки",
    many: "{count} ошибок",
    other: "{count} ошибки",
  },
  "count.warnings": {
    count: "count",
    one: "{count} предупреждение",
    few: "{count} предупреждения",
    many: "{count} предупреждений",
    other: "{count} предупреждения",
  },
  "count.topics": {
    count: "count",
    one: "{count} тема",
    few: "{count} темы",
    many: "{count} тем",
    other: "{count} темы",
  },
  "count.cards": {
    count: "count",
    one: "{count} карточка",
    few: "{count} карточки",
    many: "{count} карточек",
    other: "{count} карточки",
  },

  "error.path-outside-content": "{subject} - вне контент-репозитория",
  "error.request-id-reused":
    "requestId {subject} уже использован для другого вызова",
  "error.item-not-active": "{subject} - не review item активной карточки",
  "error.topic-exists": "Тема {subject} уже есть",
  "error.topic-not-found": "Темы {subject} нет",
  "error.card-not-found": "Карточки с id {subject} нет",
  "error.package-not-found": "По пути {subject} нет learning package",
  "error.nothing-to-undo":
    "Нет оценки с этого устройства, которую можно отменить",
  "error.nothing-to-restore":
    "Карточка {subject} не удалена после последнего коммита - возвращать нечего",
  "error.content-changed":
    "{subject} изменился, пока готовилась запись; ничего не записано",
  "error.source-not-found":
    "{subject} - не файл темы или карточки, который можно править в приложении",
  "error.search-index-invalid":
    "Индекс поиска в content bundle не читается этой версией",
  "error.id-unavailable":
    "Не удалось создать новый id: источник случайности или часы дали {subject}",
  "error.goal-not-found": "Цели {subject} нет",
  "error.module-not-found": "Модуля {subject} нет в этой цели",
  "error.goal-inactive":
    "Цель {subject} не активна, поэтому не может быть в фокусе; фокус остался прежним",
  "error.term-not-found": "Термина {subject} нет в глоссарии темы",
  "error.term-has-card":
    "У термина {subject} уже есть карточка; ничего не записано",
  "error.exercise-changed":
    "Задания модуля {subject} изменились в файле; ничего не записано",
  "error.input-invalid": "Поле входа {field} неверно",
  "error.tool-unknown": "Инструмента {subject} нет",
  "error.config-invalid": "{file}: поле {field} неверно",
  "error.config-json": "{file} - не валидный JSON",
  "hint.config-json": "Исправь синтаксис файла и вызови снова",
  "error.event-invalid":
    "У события повторения неверное поле {field}; ничего не записано",
  "error.repository-not-found":
    "В папке контента, с которой запущен сервер, нет {file}",
  "error.io-failed": "Не удаётся прочитать или записать {file}",
  "error.render-failed": "Не удалось отрисовать {file}",
  "error.scheduler-unsupported":
    "learn.config.json указывает не тот планировщик, что {expected}",
  "error.unexpected": "Непредвиденный сбой: {detail}",

  "hint.path-outside-content":
    "Передай путь от корня репозитория, без .. и ссылок, ведущих наружу",
  "hint.request-id-reused":
    "Для изменённого вызова возьми новый requestId; повторяй id только с тем же входом",
  "hint.item-not-active":
    "Бери review items из quiz_next: черновики и карточки в retired не повторяются",
  "hint.topic-exists":
    "Дополняй её через add_cards, save_summary и save_materials",
  "hint.topic-not-found":
    "Сначала создай её через create_topic или найди её <domain>/<topic> через search",
  "hint.card-not-found": "Найди id карточки через search",
  "hint.package-not-found":
    "Передай путь к файлу в inbox/, например inbox/topic.md",
  "hint.nothing-to-undo":
    "Здесь отменяются только оценки, записанные через record_review на этом устройстве",
  "hint.nothing-to-restore":
    "Удаление отменяется только до коммита; после него файл остаётся в истории git",
  "hint.content-changed":
    "Файл сохранили в это время: вызови инструмент снова, чтобы опереться на новый текст",
  "hint.source-not-found":
    "Открой файл из темы или карточки, которые показывает приложение",
  "hint.search-index-invalid":
    "Пересобери bundle командой wastech-learn build или перезапусти wastech-learn serve",
  "hint.id-unavailable":
    "Проверьте часы компьютера и повторите вызов; если это повторится, это ошибка wastech-learn",
  "hint.goal-not-found":
    "Передай имя папки цели в goals/; активные цели перечисляет goal_status",
  "hint.module-not-found":
    "Возьми id модуля из goal_status или из имени его файла - часть после NN-",
  "hint.goal-inactive": "Сначала поставь цели статус active, потом - фокус",
  "hint.term-not-found":
    "Сначала добавь термин через save_terms или возьми его написание из глоссария",
  "hint.term-has-card":
    "Карточка указана в ячейке Card термина; правь её через update_card",
  "hint.exercise-changed":
    "Вызови goal_status заново и возьми текущие позицию и текст задания",
  "hint.input-invalid": "Исправь это поле и вызови инструмент снова",
  "hint.tool-unknown":
    "Запроси список инструментов, чтобы увидеть, что есть у сервера",
  "hint.config-invalid": "Исправь значение в файле и вызови снова",
  "hint.event-invalid": "Проверь оценку и review item и вызови снова",
  "hint.repository-not-found":
    "Запусти сервер с --content, указывающим на контент-репозиторий",
  "hint.io-failed": "Проверь, что файл существует и доступен для записи",
  "hint.render-failed":
    "Проверь, что npx может запустить mermaid-cli на этой машине, и вызови снова",
  "hint.scheduler-unsupported":
    "Укажи в srs.scheduler версию, с которой идёт фреймворк, или обнови фреймворк",
  "hint.unexpected":
    "Ничего не записано; расскажи автору фреймворка, что к этому привело",
  ...cliRu,
};
