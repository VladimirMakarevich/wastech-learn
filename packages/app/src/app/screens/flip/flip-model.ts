import type { CardEntry, TopicMeta } from "@wastech-learn/core";

export type FlipOrder = "topic" | "shuffled";

/**
 * The cards a quick look through a topic shows, in the topic's order: only active ones, since a draft is
 * not confirmed yet and a retired card was put away on purpose. One entry per card, not per variant: the
 * question and the answer are both on screen, so every side of the card is seen at once.
 */
export const flipCards = (
  topic: TopicMeta,
  cards: readonly CardEntry[],
): readonly CardEntry[] => {
  const byId = new Map(cards.map((card) => [card.id, card]));
  return topic.cards.flatMap((id) => {
    const card = byId.get(id);
    return card?.status === "active" ? [card] : [];
  });
};

/**
 * The cards of a module's or a goal's quick look: the topics in the order of the modules, each with its own
 * cards in its order. A planned topic has no cards yet and an archived one was put away, so both add
 * nothing; a card is shown once even if two paths lead to it.
 */
export const scopeFlipCards = (
  paths: readonly string[],
  topics: readonly TopicMeta[],
  cards: readonly CardEntry[],
): readonly CardEntry[] => {
  const byPath = new Map(topics.map((topic) => [topic.path, topic]));
  const seen = new Set<string>();
  return paths.flatMap((path) => {
    const topic = byPath.get(path);
    if (topic === undefined || topic.status === "archived") return [];
    return flipCards(topic, cards).filter((card) => {
      if (seen.has(card.id)) return false;
      seen.add(card.id);
      return true;
    });
  });
};

/** Fisher-Yates; the random source is passed in, so a test fixes the order. */
export const shuffle = <T>(
  list: readonly T[],
  random: () => number,
): readonly T[] => {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const swap = result[i] as T;
    result[i] = result[j] as T;
    result[j] = swap;
  }
  return result;
};

/**
 * The position after a move. `total` is one past the last card: the end of the look-through, where nothing
 * more comes; moving back from there returns to the last card.
 */
export const step = (index: number, total: number, delta: number): number =>
  Math.min(total, Math.max(0, index + delta));

/**
 * The fresh cards in the order the reader already sees: those still in the topic keep their place, with
 * the content as it is now, and a card added meanwhile comes last.
 */
export const keepOrder = (
  shown: readonly CardEntry[],
  cards: readonly CardEntry[],
): readonly CardEntry[] => {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const kept = shown.flatMap((card) => {
    const fresh = byId.get(card.id);
    return fresh === undefined ? [] : [fresh];
  });
  const keptIds = new Set(kept.map((card) => card.id));
  return [...kept, ...cards.filter((card) => !keptIds.has(card.id))];
};
