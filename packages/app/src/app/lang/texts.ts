import type {
  CardEntry,
  CardTranslationEntry,
  ContentLang,
  StudyLang,
  TopicMeta,
} from "@wastech-learn/core";

const OPEN_QUESTIONS = "Open questions";

/** One language's text of a card: the card itself holds its primary one in the same fields. */
export type CardTextEntry = Omit<CardTranslationEntry, "contentHash">;

/** The card's text in `lang`, or its primary one when it has none there. */
export const textIn = (card: CardEntry, lang: ContentLang): CardTextEntry =>
  card.translation?.lang === lang ? card.translation : card;

/** The card's text in the language that is not on screen; `undefined` for a card with one text. */
export const otherText = (
  card: CardEntry,
  shown: ContentLang,
): CardTextEntry | undefined => {
  if (card.translation === undefined) return undefined;
  return card.translation.lang === shown ? card : card.translation;
};

/** A piece of a topic with the language it is really in, for its `lang` attribute. */
export interface LocalizedHtml {
  readonly lang: ContentLang;
  readonly html: string;
}

/** The topic's key idea in `lang`, or in the topic's own language when it is not translated. */
export const keyIdeaIn = (
  topic: TopicMeta,
  lang: ContentLang,
): LocalizedHtml => {
  const { translation } = topic;
  return translation?.lang === lang && translation.keyIdeaHtml !== undefined
    ? { lang, html: translation.keyIdeaHtml }
    : { lang: topic.lang, html: topic.keyIdeaHtml };
};

/** A summary section as the topic's screen shows it, with the language its text is really in. */
export interface LocalizedSection extends LocalizedHtml {
  /** The fixed English key, the same in both files, so an anchor leads to the same section. */
  readonly name: string;
}

export interface TopicTextEntry {
  readonly title: { readonly lang: ContentLang; readonly text: string };
  readonly keyIdea: LocalizedHtml;
  readonly sections: readonly LocalizedSection[];
}

/**
 * The topic read in `lang`, part by part: what is not translated, and the open questions, which never are,
 * stay in the topic's own language. The primary summary gives the order; a section only the second one has
 * comes after.
 */
export const topicIn = (
  topic: TopicMeta,
  lang: ContentLang,
): TopicTextEntry => {
  const second =
    topic.translation?.lang === lang ? topic.translation : undefined;
  const translated = new Map(
    (second?.summary ?? [])
      .filter((section) => section.name !== OPEN_QUESTIONS)
      .map((section) => [section.name, section.html]),
  );
  const names = new Set([
    ...topic.summary.map((section) => section.name),
    ...translated.keys(),
  ]);
  const primary = new Map(
    topic.summary.map((section) => [section.name, section.html]),
  );
  return {
    title:
      second?.title === undefined
        ? { lang: topic.lang, text: topic.title }
        : { lang, text: second.title },
    keyIdea: keyIdeaIn(topic, lang),
    sections: [...names].map((name) => {
      const html = translated.get(name);
      return html === undefined
        ? { name, lang: topic.lang, html: primary.get(name) ?? "" }
        : { name, lang, html };
    }),
  };
};

/** The language a switch goes to: the one of the pair that is not on screen. */
export const switched = (shown: ContentLang): StudyLang =>
  shown === "ru" ? "en" : "ru";
