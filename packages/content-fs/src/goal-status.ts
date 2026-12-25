import {
  goalFallbacks,
  type ContentModel,
  type Goal,
  type GoalStatus as GoalLifecycle,
  type GoalStatusInput,
  type StudyLang,
} from "@wastech-learn/core";
import {
  goalProgress,
  toGoalContent,
  toGoalSource,
  type GoalStep,
} from "@wastech-learn/session";
import type { ReplayState, Scheduler, SrsConfig } from "@wastech-learn/srs";
import { requireGoal } from "./write/goal.js";
import type { Snapshot } from "./workspace.js";

export type GoalStatusStep =
  | {
      readonly kind: "capture";
      readonly module: string;
      readonly topic: string;
    }
  | {
      readonly kind: "exercise";
      readonly module: string;
      readonly index: number;
      readonly text: string;
    };

export interface GoalStatusExercise {
  /** Place among the module's exercises, from zero: with `text`, the address `mark_exercise` takes. */
  readonly index: number;
  readonly text: string;
  readonly done: boolean;
  readonly doneOn?: string;
}

export interface GoalStatusModule {
  readonly id: string;
  readonly title: string;
  /** `null` when the passport does not name the module's phase. */
  readonly phase: string | null;
  readonly parallel: boolean;
  /** A draft module is listed but stays out of the goal's numbers and steps. */
  readonly active: boolean;
  readonly coverage: { readonly captured: number; readonly total: number };
  readonly retrievability: number | null;
  readonly newItems: number;
  readonly topics: readonly {
    readonly path: string;
    readonly captured: boolean;
    readonly retrievability: number | null;
  }[];
  readonly exercises: readonly GoalStatusExercise[];
}

export interface GoalStatusEntry {
  readonly goal: string;
  readonly title: string;
  readonly status: GoalLifecycle;
  /** The goal whose topics the queue introduces first, by the same rules the app follows. */
  readonly focus: boolean;
  readonly horizon: string | null;
  /** The language to quiz the goal's cards in; `null` when the passport names none. */
  readonly studyLang: StudyLang | null;
  readonly coverage: { readonly captured: number; readonly total: number };
  /** Mean retrievability now of the reviewed items; `null` while none was reviewed. */
  readonly retrievability: number | null;
  /** The same at the start of the horizon day if nothing is reviewed until then; `null` without one ahead. */
  readonly forecast: number | null;
  readonly newItems: number;
  readonly steps: {
    readonly main: GoalStatusStep | null;
    readonly parallel: GoalStatusStep | null;
  };
  readonly modules: readonly GoalStatusModule[];
}

export interface GoalStatusReport {
  readonly goals: readonly GoalStatusEntry[];
}

// Two digits are all a chat needs to say "about 80%"; the rest would only cost tokens.
const rounded = (value: number | null): number | null =>
  value === null ? null : Math.round(value * 100) / 100;

const stepOf = (step: GoalStep | null): GoalStatusStep | null => {
  if (step === null) return null;
  if (step.kind === "capture") return step;
  return {
    kind: "exercise",
    module: step.module,
    index: step.index,
    text: step.text,
  };
};

const entryOf = (
  goal: Goal,
  focus: string | undefined,
  model: ContentModel,
  state: ReplayState,
  scheduler: Scheduler,
  config: Pick<SrsConfig, "timezone" | "dayStartsAt">,
  now: Date,
): GoalStatusEntry => {
  const progress = goalProgress(
    toGoalSource(goal),
    toGoalContent(model),
    state,
    scheduler,
    config,
    now,
  );
  const { frontMatter } = goal.index;
  return {
    goal: goal.slug,
    title: frontMatter.title,
    status: frontMatter.status,
    focus: focus === goal.slug,
    horizon: frontMatter.horizon ?? null,
    studyLang: frontMatter.studyLang ?? null,
    coverage: progress.coverage,
    retrievability: rounded(progress.retrievability),
    forecast: rounded(progress.forecast),
    newItems: progress.newItems,
    steps: {
      main: stepOf(progress.steps.main),
      parallel: stepOf(progress.steps.parallel),
    },
    modules: progress.modules.map((module, position) => {
      const source = goal.modules[position];
      return {
        id: module.id,
        title: source?.title ?? module.id,
        phase: module.phase,
        parallel: module.parallel,
        active: module.active,
        coverage: module.coverage,
        retrievability: rounded(module.retrievability),
        newItems: module.newItems,
        topics: module.topics.map((topic) => ({
          path: topic.path,
          captured: topic.captured,
          retrievability: rounded(topic.retrievability),
        })),
        exercises: (source?.exercises ?? []).map((exercise, index) => ({
          index,
          text: exercise.text,
          done: exercise.done,
          ...(exercise.doneOn === undefined ? {} : { doneOn: exercise.doneOn }),
        })),
      };
    }),
  };
};

/**
 * Where goals stand, for a chat: coverage, memory, the forecast to the horizon, the next steps and each
 * module's exercises with the place and text `mark_exercise` needs. A named goal is reported whatever
 * its status; without a name, every active goal, the one in focus first.
 */
export const goalStatusReport = (
  snapshot: Snapshot,
  input: GoalStatusInput,
  state: ReplayState,
  scheduler: Scheduler,
  config: Pick<SrsConfig, "timezone" | "dayStartsAt">,
  now: Date,
): GoalStatusReport => {
  const { model } = snapshot.parsed;
  const { focus } = goalFallbacks(model.goals.map(toGoalSource));
  const goals =
    input.goal === undefined
      ? model.goals
          .filter((goal) => goal.index.frontMatter.status === "active")
          // The model keeps goals by slug and the sort is stable, so the rest stay in that order.
          .sort((a, b) => Number(b.slug === focus) - Number(a.slug === focus))
      : [requireGoal(snapshot, input.goal)];
  return {
    goals: goals.map((goal) =>
      entryOf(goal, focus, model, state, scheduler, config, now),
    ),
  };
};
