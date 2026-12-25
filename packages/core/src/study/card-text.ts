import type { Card, CardText } from "../model.js";
import type { ContentLang } from "../schema/common.js";
import { findSection } from "../parse/sections.js";

/** The card's text in its primary language, in the same shape as its translation. */
export const primaryText = (card: Card): CardText => ({
  lang: card.lang,
  question: card.question,
  answer: card.answer,
  rubric: findSection(card.sections, "Rubric"),
  explanation: findSection(card.sections, "Explanation"),
  contentHash: card.contentHash,
});

/** Every complete text of the card, the primary one first: what a rule about wording has to go through. */
export const cardTexts = (card: Card): readonly CardText[] =>
  card.translation === undefined
    ? [primaryText(card)]
    : [primaryText(card), card.translation];

/** The text in `lang`, or the primary one when the card has none in it: a card is never left without a text. */
export const cardTextIn = (card: Card, lang: ContentLang): CardText =>
  card.translation?.lang === lang ? card.translation : primaryText(card);
