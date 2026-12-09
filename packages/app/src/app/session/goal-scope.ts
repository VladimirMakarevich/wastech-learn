import type { GoalMeta, GoalModuleMeta } from "@wastech-learn/core";
import { bundleGoalSource, goalScopeTopics } from "@wastech-learn/session";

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
