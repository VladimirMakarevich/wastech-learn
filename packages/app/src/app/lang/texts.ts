import type {
  CardEntry,
  CardTranslationEntry,
  ContentLang,
  TopicMeta,
} from "@wastech-learn/core";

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
