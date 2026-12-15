import { translateIn, type Catalogs } from "../../i18n/format";
import type { Message, MessageParams, UiLang } from "../../i18n/message";

/*
 * The glossary screen's own catalog, loaded with that screen like the goal screens' catalog: the initial
 * bundle carries every language of the main catalog, and these sentences are needed only once a glossary
 * is open. The parity test keeps the languages in step.
 */

const en = {
  "glossary.title-all": "Glossary",
  "glossary.terms": { one: "{count} term", other: "{count} terms" },
  "glossary.in-review": {
    one: "{count} in review",
    other: "{count} in review",
  },
  "glossary.view": "View",
  "glossary.view-list": "List",
  "glossary.view-cards": "Cards",
  "glossary.order": "Term order",
  "glossary.order-topic": "As learned",
  "glossary.order-alpha": "A-Z",
  "glossary.search": "Search terms and definitions",
  "glossary.all": "All",
  "glossary.domain": "Domain",
  "glossary.topic": "Topic",
  "glossary.kind": "Kind",
  "glossary.kind-term": "terms",
  "glossary.kind-buzzword": "buzzwords",
  "glossary.buzzword": "buzzword",
  "glossary.remember": "Remember",
  "glossary.remember-label": "Remember “{term}”: a card for review",
  "glossary.remembered": "In review",
  "glossary.remembered-label": "“{term}” is in review: open its card",
  "glossary.remember-done":
    "Card added: “{term}” comes up in review with the new cards",
  "glossary.direction": "Front side",
  "glossary.direction-term": "Term",
  "glossary.direction-definition": "Definition",
  "glossary.order-cards": "Card order",
  "glossary.order-cards-list": "In order",
  "glossary.order-cards-shuffled": "Shuffled",
  "glossary.show-all": "Show the back at once",
  "glossary.reveal-definition": "Show the definition",
  "glossary.reveal-term": "Show the term",
  "glossary.previous": "Previous",
  "glossary.next": "Next",
  "glossary.counter": "{done} / {total}",
  "glossary.done":
    "That was all of them: {terms}. Nothing was written and the schedule stays as it was",
  "glossary.again": "Once more",
  "glossary.empty-topic":
    "This topic has no glossary yet. In Claude Code, the learn-glossary skill builds one",
  "glossary.empty-scope": "These topics have no glossary yet",
  "glossary.empty-all":
    "No glossaries yet. In Claude Code, the learn-glossary skill builds one for a topic",
  "glossary.none-found": "No terms match the filters",
  "glossary.clear": "Clear the filters",
  "glossary.back-topic": "Back to the topic",
  "glossary.back-goal": "Back to the goal",
  "glossary.open-topic": "Open the topic",
  "glossary.shortcut-reveal": "show, next",
  "glossary.shortcut-move": "previous, next",
  "glossary.shortcut-direction": "front side",
  "glossary.shortcut-shuffle": "shuffle",
  "glossary.shortcut-view": "list or cards",
} as const satisfies Record<string, Message>;

export type GlossaryMessageKey = keyof typeof en;

const ru: Readonly<Record<GlossaryMessageKey, Message>> = {
  "glossary.title-all": "Глоссарий",
  "glossary.terms": {
    one: "{count} термин",
    few: "{count} термина",
    many: "{count} терминов",
    other: "{count} термина",
  },
  "glossary.in-review": {
    one: "{count} в повторении",
    few: "{count} в повторении",
    many: "{count} в повторении",
    other: "{count} в повторении",
  },
  "glossary.view": "Вид",
  "glossary.view-list": "Список",
  "glossary.view-cards": "Карточки",
  "glossary.order": "Порядок терминов",
  "glossary.order-topic": "Как в теме",
  "glossary.order-alpha": "А-Я",
  "glossary.search": "Поиск по терминам и определениям",
  "glossary.all": "Все",
  "glossary.domain": "Домен",
  "glossary.topic": "Тема",
  "glossary.kind": "Вид",
  "glossary.kind-term": "термины",
  "glossary.kind-buzzword": "buzzwords",
  "glossary.buzzword": "buzzword",
  "glossary.remember": "Запомнить",
  "glossary.remember-label": "Запомнить «{term}»: карточка для повторения",
  "glossary.remembered": "В повторении",
  "glossary.remembered-label": "«{term}» в повторении: открыть карточку",
  "glossary.remember-done":
    "Карточка добавлена: «{term}» придёт в повторение вместе с новыми",
  "glossary.direction": "Лицевая сторона",
  "glossary.direction-term": "Термин",
  "glossary.direction-definition": "Определение",
  "glossary.order-cards": "Порядок карточек",
  "glossary.order-cards-list": "По порядку",
  "glossary.order-cards-shuffled": "Вперемешку",
  "glossary.show-all": "Сразу показывать оборот",
  "glossary.reveal-definition": "Показать определение",
  "glossary.reveal-term": "Показать термин",
  "glossary.previous": "Назад",
  "glossary.next": "Дальше",
  "glossary.counter": "{done} / {total}",
  "glossary.done":
    "Это все: {terms}. Ничего не записано, расписание не изменилось",
  "glossary.again": "Ещё раз",
  "glossary.empty-topic":
    "У этой темы пока нет глоссария. В Claude Code его соберёт skill learn-glossary",
  "glossary.empty-scope": "У этих тем пока нет глоссария",
  "glossary.empty-all":
    "Глоссариев пока нет. В Claude Code skill learn-glossary соберёт его для темы",
  "glossary.none-found": "Под фильтры не подходит ни один термин",
  "glossary.clear": "Сбросить фильтры",
  "glossary.back-topic": "Назад к теме",
  "glossary.back-goal": "Назад к цели",
  "glossary.open-topic": "Открыть тему",
  "glossary.shortcut-reveal": "показать, дальше",
  "glossary.shortcut-move": "назад, дальше",
  "glossary.shortcut-direction": "лицевая сторона",
  "glossary.shortcut-shuffle": "вперемешку",
  "glossary.shortcut-view": "список или карточки",
};

const pl: Readonly<Record<GlossaryMessageKey, Message>> = {
  "glossary.title-all": "Słowniczek",
  "glossary.terms": {
    one: "{count} termin",
    few: "{count} terminy",
    many: "{count} terminów",
    other: "{count} terminu",
  },
  "glossary.in-review": {
    one: "{count} w powtórkach",
    few: "{count} w powtórkach",
    many: "{count} w powtórkach",
    other: "{count} w powtórkach",
  },
  "glossary.view": "Widok",
  "glossary.view-list": "Lista",
  "glossary.view-cards": "Karty",
  "glossary.order": "Kolejność terminów",
  "glossary.order-topic": "Jak w temacie",
  "glossary.order-alpha": "A-Z",
  "glossary.search": "Szukaj w terminach i definicjach",
  "glossary.all": "Wszystkie",
  "glossary.domain": "Domena",
  "glossary.topic": "Temat",
  "glossary.kind": "Rodzaj",
  "glossary.kind-term": "terminy",
  "glossary.kind-buzzword": "buzzwordy",
  "glossary.buzzword": "buzzword",
  "glossary.remember": "Zapamiętaj",
  "glossary.remember-label": "Zapamiętaj „{term}”: karta do powtórek",
  "glossary.remembered": "W powtórkach",
  "glossary.remembered-label": "„{term}” jest w powtórkach: otwórz kartę",
  "glossary.remember-done":
    "Karta dodana: „{term}” przyjdzie do powtórki razem z nowymi",
  "glossary.direction": "Strona przednia",
  "glossary.direction-term": "Termin",
  "glossary.direction-definition": "Definicja",
  "glossary.order-cards": "Kolejność kart",
  "glossary.order-cards-list": "Po kolei",
  "glossary.order-cards-shuffled": "Losowo",
  "glossary.show-all": "Od razu pokazuj drugą stronę",
  "glossary.reveal-definition": "Pokaż definicję",
  "glossary.reveal-term": "Pokaż termin",
  "glossary.previous": "Wstecz",
  "glossary.next": "Dalej",
  "glossary.counter": "{done} / {total}",
  "glossary.done":
    "To wszystkie: {terms}. Nic nie zapisano, harmonogram się nie zmienił",
  "glossary.again": "Jeszcze raz",
  "glossary.empty-topic":
    "Ten temat nie ma jeszcze słowniczka. W Claude Code zbuduje go skill learn-glossary",
  "glossary.empty-scope": "Te tematy nie mają jeszcze słowniczka",
  "glossary.empty-all":
    "Nie ma jeszcze słowniczków. W Claude Code skill learn-glossary zbuduje go dla tematu",
  "glossary.none-found": "Żaden termin nie pasuje do filtrów",
  "glossary.clear": "Wyczyść filtry",
  "glossary.back-topic": "Wróć do tematu",
  "glossary.back-goal": "Wróć do celu",
  "glossary.open-topic": "Otwórz temat",
  "glossary.shortcut-reveal": "pokaż, dalej",
  "glossary.shortcut-move": "wstecz, dalej",
  "glossary.shortcut-direction": "strona przednia",
  "glossary.shortcut-shuffle": "losowo",
  "glossary.shortcut-view": "lista albo karty",
};

export const GLOSSARY_CATALOGS: Catalogs<GlossaryMessageKey> = { ru, en, pl };

export const translateGlossary = (
  lang: UiLang,
  key: GlossaryMessageKey,
  params?: MessageParams,
): string => translateIn(GLOSSARY_CATALOGS, lang, key, params);
