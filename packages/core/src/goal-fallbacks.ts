import type { Goal } from "./model.js";
import type { GoalStatus } from "./schema/front-matter.js";

// Lives here rather than with the parser so the fallback rules stay free of the Markdown pipeline and a
// browser host can import them.
export const compareSlugs = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

/**
 * The part of a goal the fallback rules read. Both the content model and the bundle fit it, so the
 * compiler and the progress over either of them pick the same goal in focus and the same modules
 * without a phase.
 */
export interface GoalFallbackInput {
  readonly slug: string;
  readonly status: GoalStatus;
  readonly focus: boolean;
  readonly phases: readonly { readonly id: string }[];
  readonly modules: readonly { readonly id: string; readonly phase: string }[];
}

/** The content model's goal in the shape the fallback rules read. */
export const goalFallbackInput = (goal: Goal): GoalFallbackInput => ({
  slug: goal.slug,
  status: goal.index.frontMatter.status,
  focus: goal.index.frontMatter.focus === true,
  phases: goal.index.frontMatter.phases,
  modules: goal.modules.map((module) => ({
    id: module.id,
    phase: module.frontMatter.phase,
  })),
});

export interface GoalFallbacks {
  /** The slug of the one goal in focus: the first active goal by slug that asks for it. */
  readonly focus: string | undefined;
  /** Per goal slug, the ids of modules whose phase the passport does not name; they go last, "No phase". */
  readonly unphased: ReadonlyMap<string, ReadonlySet<string>>;
}

/**
 * How a goal is shown while `check` still reports an error between its files: an inconsistency in a plan
 * must never stop review, so every case has one answer. Two active goals in focus leave the focus with
 * the first by slug; a focus on a goal that is not active does nothing; a module of an unknown phase is
 * kept, at the end. A module missing from `## Modules` needs no rule: modules are read from their files.
 */
export const goalFallbacks = (
  goals: readonly GoalFallbackInput[],
): GoalFallbacks => {
  const focus = goals
    .filter((goal) => goal.focus && goal.status === "active")
    .map((goal) => goal.slug)
    .sort(compareSlugs)[0];
  const unphased = new Map<string, ReadonlySet<string>>();
  for (const goal of goals) {
    const phases = new Set(goal.phases.map((phase) => phase.id));
    const ids = goal.modules
      .filter((module) => !phases.has(module.phase))
      .map((module) => module.id);
    if (ids.length > 0) unphased.set(goal.slug, new Set(ids));
  }
  return { focus, unphased };
};
