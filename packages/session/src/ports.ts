import {
  goalFallbacks,
  type ContentBundle,
  type ContentModel,
  type LearnConfig,
  type ReviewEvent,
} from "@wastech-learn/core";
import type { QueueCard, ReplayEvent, SrsConfig } from "@wastech-learn/srs";
import {
  bundleGoalSource,
  goalScopeTopics,
  toGoalSource,
  type GoalSource,
} from "./goal.js";

// The two pure packages never import each other, so srs states its inputs as narrow ports. These bridges
// are where the type checker proves that core's parsed values fit them: a field renamed on either side
// fails the build here instead of at runtime.

export const toReplayEvents = (
  events: readonly ReviewEvent[],
): readonly ReplayEvent[] => events satisfies readonly ReplayEvent[];

export const toSrsConfig = (config: LearnConfig): SrsConfig =>
  config satisfies SrsConfig;

interface QueueSource {
  readonly topic: string;
  readonly created: string;
  readonly cardId: string;
  readonly items: readonly string[];
  readonly idea: string | undefined;
  readonly domain: string;
  readonly type: string;
  readonly status: string;
}

/**
 * The topics of the goal in focus with their rank, in the order of its modules and their `topics`. The
 * fallback rules pick the goal, so a focus `check` still reports as an error orders the queue the same way
 * the screens show it; without a goal in focus the map is empty.
 */
const focusRanks = (
  goals: readonly GoalSource[],
): ReadonlyMap<string, number> => {
  const slug = goalFallbacks(goals).focus;
  const goal = goals.find((entry) => entry.slug === slug);
  return new Map(
    (goal === undefined ? [] : goalScopeTopics(goal)).map((path, rank) => [
      path,
      rank,
    ]),
  );
};

// Cards of an archived topic never reach the queue: archiving a topic is how the owner sets a whole
// subject aside without retiring its cards one by one, and the chat quiz and the app must agree on it.
// The topics of the goal in focus come first, in the goal's own order: srs takes new cards per domain in
// the order given here, so this is all a focus changes, while limits, due items and replay stay as they
// are. Then the most recently captured topic first, so what was just learned in a chat comes up while it
// is fresh, then by card creation date and id. The chat quiz reads the model and the app reads the
// bundle; both go through this one order, so they introduce new cards identically.
const ordered = (
  topics: readonly {
    readonly path: string;
    readonly created: string;
    readonly status: string;
  }[],
  sources: readonly QueueSource[],
  goals: readonly GoalSource[],
): readonly QueueCard[] => {
  const topicCreated = new Map(
    topics.map((topic) => [topic.path, topic.created]),
  );
  const archived = new Set(
    topics
      .filter((topic) => topic.status === "archived")
      .map((topic) => topic.path),
  );
  const focus = focusRanks(goals);
  const rank = (topic: string): number => focus.get(topic) ?? focus.size;
  return sources
    .filter((source) => !archived.has(source.topic))
    .sort(
      (a, b) =>
        rank(a.topic) - rank(b.topic) ||
        (topicCreated.get(b.topic) ?? "").localeCompare(
          topicCreated.get(a.topic) ?? "",
          "en",
        ) ||
        a.topic.localeCompare(b.topic, "en") ||
        a.created.localeCompare(b.created, "en") ||
        a.cardId.localeCompare(b.cardId, "en"),
    )
    .flatMap((source) =>
      source.items.map((item) => ({
        item,
        cardId: source.cardId,
        idea: source.idea,
        domain: source.domain,
        type: source.type,
        status: source.status,
      })),
    );
};

/** The review items of the content in the order new cards are introduced. */
export const toQueueCards = (model: ContentModel): readonly QueueCard[] =>
  ordered(
    model.topics.map((topic) => ({
      path: topic.path,
      created: topic.index.frontMatter.created,
      status: topic.index.frontMatter.status,
    })),
    model.cards.map((card) => ({
      topic: card.topic,
      created: card.frontMatter.created,
      cardId: card.id,
      items: card.items,
      idea: card.frontMatter.idea,
      domain: card.domain,
      type: card.frontMatter.type,
      status: card.frontMatter.status,
    })),
    model.goals.map(toGoalSource),
  );

/** The same review items, in the same order, from the content bundle the app reads. */
export const bundleQueueCards = (
  bundle: Pick<ContentBundle, "topics" | "cards" | "goals">,
): readonly QueueCard[] =>
  ordered(
    bundle.topics,
    bundle.cards.map((card) => ({
      topic: card.topic,
      created: card.created,
      cardId: card.id,
      items: card.variants.map((variant) => `${card.id}:${variant}`),
      idea: card.idea ?? undefined,
      domain: card.domain,
      type: card.type,
      status: card.status,
    })),
    (bundle.goals ?? []).map(bundleGoalSource),
  );
