import type { ContentBundle, ContentLang } from "@wastech-learn/core";
import type { QueueCard } from "@wastech-learn/srs";
import { bundleQueueCards } from "./ports.js";

/** One language of a card, as far as the review log cares. */
export interface DeckText {
  readonly lang: ContentLang;
  readonly contentHash: string;
}

/** What a session draws from: every review item in introduction order and the texts each card has now. */
export interface SessionDeck {
  readonly cards: readonly QueueCard[];
  readonly byItem: ReadonlyMap<string, QueueCard>;
  /** Card id → its texts, the primary one first: a rating records the one the answer was shown in. */
  readonly texts: ReadonlyMap<string, readonly DeckText[]>;
  /** Card id → topic path, so a session over a module or a goal can narrow every rebuilt queue to its topics. */
  readonly topicOf: ReadonlyMap<string, string>;
}

export const deckFromBundle = (
  bundle: Pick<ContentBundle, "topics" | "cards" | "goals">,
): SessionDeck => {
  const cards = bundleQueueCards(bundle);
  return {
    cards,
    byItem: new Map(cards.map((card) => [card.item, card])),
    texts: new Map(
      bundle.cards.map((card) => [
        card.id,
        [
          card,
          ...(card.translation === undefined ? [] : [card.translation]),
        ].map(({ lang, contentHash }) => ({ lang, contentHash })),
      ]),
    ),
    topicOf: new Map(bundle.cards.map((card) => [card.id, card.topic])),
  };
};

/**
 * Whether the text a card was last answered on is gone from it. The answer's hash is looked up among all of
 * the card's texts, so an edit of the other language, or a translation added later, does not mark the card,
 * and an event written before events had a language needs none.
 */
export const isTextChanged = (
  deck: Pick<SessionDeck, "texts">,
  cardId: string,
  answeredHash: string | undefined,
): boolean => {
  if (answeredHash === undefined) return false;
  const texts = deck.texts.get(cardId) ?? [];
  // A card that left the content has no texts and nothing to compare: it is gone, not changed.
  return (
    texts.length > 0 && texts.every((text) => text.contentHash !== answeredHash)
  );
};

/**
 * The entries whose card belongs to one of `topics`, in their order; no topics given keeps every entry. A
 * scoped session, its "new cards waiting" hint and the end screen's goal share all narrow by this one rule.
 */
export const narrowToTopics = <T extends { readonly cardId: string }>(
  entries: readonly T[],
  deck: Pick<SessionDeck, "topicOf">,
  topics: readonly string[] | undefined,
): readonly T[] => {
  if (topics === undefined) return entries;
  const scope = new Set(topics);
  return entries.filter((entry) => {
    const topic = deck.topicOf.get(entry.cardId);
    return topic !== undefined && scope.has(topic);
  });
};
