import type { ContentBundle } from "@wastech-learn/core";
import type { QueueCard } from "@wastech-learn/srs";
import { bundleQueueCards } from "./ports.js";

/** What a session draws from: every review item in introduction order and each card's current hash. */
export interface SessionDeck {
  readonly cards: readonly QueueCard[];
  readonly byItem: ReadonlyMap<string, QueueCard>;
  /** Card id → content hash, written into every rating and compared with the hash last answered on. */
  readonly contentHash: ReadonlyMap<string, string>;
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
    contentHash: new Map(
      bundle.cards.map((card) => [card.id, card.contentHash]),
    ),
    topicOf: new Map(bundle.cards.map((card) => [card.id, card.topic])),
  };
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
