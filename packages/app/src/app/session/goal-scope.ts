import type { GoalMeta, GoalModuleMeta } from "@wastech-learn/core";
import {
  bundleGoalSource,
  goalScopeTopics,
  narrowToTopics,
} from "@wastech-learn/session";
import type { LibrarySnapshot } from "../data/snapshot";

/** A goal or one of its modules as the area of a session or a quick look. */
export interface GoalScope {
  readonly goal: GoalMeta;
  /** `undefined` for the whole goal. */
  readonly module: GoalModuleMeta | undefined;
  /** Topic paths in the order of the modules, as the session engine narrows to them. */
  readonly topics: readonly string[];
}

/**
 * The scope a link names by `?goal=` (or the route's slug) and `?module=`. `undefined` when the goal or the
 * module is not in the bundle: a stale link must not quietly widen to something else.
 */
export const goalScope = (
  goals: readonly GoalMeta[] | undefined,
  slug: string,
  moduleId: string | undefined,
): GoalScope | undefined => {
  const goal = goals?.find((candidate) => candidate.slug === slug);
  if (goal === undefined) return undefined;
  const module =
    moduleId === undefined
      ? undefined
      : goal.modules.find((candidate) => candidate.id === moduleId);
  if (moduleId !== undefined && module === undefined) return undefined;
  return {
    goal,
    module,
    topics: goalScopeTopics(bundleGoalSource(goal), moduleId),
  };
};

/**
 * New items of a scope's topics that the day's queue does not take. srs lets each domain take in only so
 * many new cards a day, and a scoped session narrows that queue instead of widening it, so the empty screen
 * of such a session counts what waits: otherwise it contradicts the "N new" the Roadmap shows for them.
 */
export const newWaitingInScope = (
  snapshot: Pick<LibrarySnapshot, "state" | "deck">,
  queued: readonly { readonly item: string }[],
  topics: readonly string[],
): number => {
  const taken = new Set(queued.map((entry) => entry.item));
  return narrowToTopics(snapshot.deck.cards, snapshot.deck, topics).filter(
    (card) => {
      const item = snapshot.state.items.get(card.item);
      return (
        card.status === "active" &&
        item?.suspended !== true &&
        (item === undefined || item.dueAt === null) &&
        !taken.has(card.item)
      );
    },
  ).length;
};
