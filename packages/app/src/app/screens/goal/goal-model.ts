import type {
  ContentLang,
  GoalExerciseBody,
  GoalExerciseMeta,
  GoalMeta,
  GoalStatus,
} from "@wastech-learn/core";
import {
  bundleGoalContent,
  bundleGoalSource,
  goalProgress,
  type GoalContent,
  type GoalCoverage,
  type GoalMemory,
  type GoalProgress,
  type GoalStep,
} from "@wastech-learn/session";
import type { LibrarySnapshot } from "../../data/snapshot";
import { intervalLabel, percent } from "../../format/duration";
import { translate } from "../../i18n/format";
import type { UiLang } from "../../i18n/message";
import { translateGoal } from "./goal-messages";

export interface GoalRow {
  readonly slug: string;
  readonly title: string;
  readonly lang: ContentLang;
  readonly status: GoalStatus;
  readonly focus: boolean;
  readonly horizonStart: number | null;
  readonly coverage: GoalCoverage;
  readonly memory: GoalMemory;
}

/** The goals list: what is being worked on, then drafts, then the finished and archived ones folded away. */
export interface GoalsOverview {
  readonly active: readonly GoalRow[];
  readonly drafts: readonly GoalRow[];
  readonly rest: readonly GoalRow[];
}

export interface TopicView extends GoalMemory {
  readonly path: string;
  /** The topic's title, the module's title for a planned one, or its path when neither exists. */
  readonly title: string;
  readonly captured: boolean;
  readonly archived: boolean;
  readonly dueAt: number | null;
  /** What to paste into Claude Code to capture a planned topic into this module; `null` once captured. */
  readonly captureCommand: string | null;
}

export interface ModuleView extends GoalMemory {
  readonly id: string;
  readonly order: number;
  readonly title: string;
  readonly draft: boolean;
  readonly file: string;
  readonly outcomeHtml: string;
  readonly coverage: GoalCoverage;
  readonly exercises: readonly GoalExerciseMeta[];
  readonly exercisesDone: number;
  readonly topics: readonly TopicView[];
}

export interface PhaseGroup {
  /** `null` for the modules whose phase the passport does not name, shown last as "No phase". */
  readonly id: string | null;
  readonly title: string | null;
  readonly parallel: boolean;
  readonly modules: readonly ModuleView[];
}

export interface GoalView {
  readonly goal: GoalMeta;
  readonly progress: GoalProgress;
  readonly phases: readonly PhaseGroup[];
  /** Every module in the order the screen lists them, which the arrow keys walk. */
  readonly modules: readonly ModuleView[];
}

const STATUS_ORDER: Readonly<Record<GoalStatus, number>> = {
  active: 0,
  draft: 1,
  done: 2,
  archived: 3,
};

const progressOf = (
  snapshot: LibrarySnapshot,
  goal: GoalMeta,
  content: GoalContent,
): GoalProgress =>
  goalProgress(
    bundleGoalSource(goal),
    content,
    snapshot.state,
    snapshot.context.scheduler,
    snapshot.context.config,
    snapshot.now,
  );

/**
 * The goals of the bundle with their coverage and memory. The goal in focus leads the active ones; done
 * goals come before archived ones, each group otherwise in the bundle's slug order.
 */
export const goalsOverview = (snapshot: LibrarySnapshot): GoalsOverview => {
  const goals = snapshot.bundle.goals ?? [];
  const content = bundleGoalContent(snapshot.bundle);
  const rows = goals
    .map((goal, index) => {
      const progress = progressOf(snapshot, goal, content);
      const row: GoalRow = {
        slug: goal.slug,
        title: goal.title,
        lang: goal.lang,
        status: goal.status,
        focus: goal.focus,
        horizonStart: progress.horizonStart,
        coverage: progress.coverage,
        memory: progress,
      };
      return { row, index };
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.row.status] - STATUS_ORDER[b.row.status] ||
        Number(b.row.focus) - Number(a.row.focus) ||
        a.index - b.index,
    )
    .map(({ row }) => row);
  return {
    active: rows.filter((row) => row.status === "active"),
    drafts: rows.filter((row) => row.status === "draft"),
    rest: rows.filter(
      (row) => row.status === "done" || row.status === "archived",
    ),
  };
};

/** The command the app copies for a planned topic, in the form `learn-capture` reads. */
export const captureCommand = (
  goal: string,
  module: string,
  path: string,
): string => `/learn-capture ${path} goal=${goal} module=${module}`;

/**
 * One goal as its screen shows it: the modules grouped by the phases of the passport, a draft module at the
 * end of its phase, the modules of an unknown phase last, each topic with its memory or as planned.
 */
export const goalView = (
  snapshot: LibrarySnapshot,
  goal: GoalMeta,
): GoalView => {
  const progress = progressOf(
    snapshot,
    goal,
    bundleGoalContent(snapshot.bundle),
  );
  const modules = goal.modules.flatMap((module, index) => {
    const numbers = progress.modules[index];
    if (numbers?.id !== module.id) return [];
    const view: ModuleView = {
      id: module.id,
      order: module.order,
      title: module.title,
      draft: module.status === "draft",
      file: module.file,
      outcomeHtml: module.outcomeHtml,
      coverage: numbers.coverage,
      exercises: module.exercises,
      exercisesDone: numbers.exercises.done,
      retrievability: numbers.retrievability,
      forecast: numbers.forecast,
      reviewedItems: numbers.reviewedItems,
      newItems: numbers.newItems,
      topics: numbers.topics.map((topic) => {
        const meta = module.topics.find((entry) => entry.path === topic.path);
        return {
          ...topic,
          title: meta?.title ?? topic.path,
          captureCommand: topic.captured
            ? null
            : captureCommand(goal.slug, module.id, topic.path),
        };
      }),
    };
    return [{ view, phase: numbers.phase, parallel: numbers.parallel }];
  });
  const inPhase = (id: string | null): readonly ModuleView[] => {
    const own = modules.filter((entry) => entry.phase === id);
    return [
      ...own.filter((entry) => !entry.view.draft),
      ...own.filter((entry) => entry.view.draft),
    ].map((entry) => entry.view);
  };
  const phases: PhaseGroup[] = goal.phases.map((phase) => ({
    id: phase.id,
    title: phase.title,
    parallel: phase.parallel,
    modules: inPhase(phase.id),
  }));
  phases.push({
    id: null,
    title: null,
    parallel: false,
    modules: inPhase(null),
  });
  const shown = phases.filter((phase) => phase.modules.length > 0);
  return {
    goal,
    progress,
    phases: shown,
    modules: shown.flatMap((phase) => phase.modules),
  };
};

/**
 * The module the screen opens on: the one the next step of the main line is in, else the parallel line's,
 * else the first. A module asked for by id wins while the goal still has it.
 */
export const selectedModule = (
  view: GoalView,
  requested: string | undefined,
): ModuleView | undefined => {
  const byId = (id: string | undefined): ModuleView | undefined =>
    id === undefined
      ? undefined
      : view.modules.find((module) => module.id === id);
  const { main, parallel } = view.progress.steps;
  return (
    byId(requested) ??
    byId(main?.module) ??
    byId(parallel?.module) ??
    view.modules[0]
  );
};

/**
 * Whether a module has anything to review or look through: it is part of the plan and one of its topics is
 * captured and not archived. A module of only planned topics would open an empty session.
 */
export const moduleHasCards = (
  module: Pick<ModuleView, "draft" | "topics">,
): boolean =>
  !module.draft &&
  module.topics.some((topic) => topic.captured && !topic.archived);

/** The same for the whole goal: any module of it counts. */
export const goalHasCards = (view: Pick<GoalView, "modules">): boolean =>
  view.modules.some(moduleHasCards);

/**
 * What the focus button offers: an active goal can take the focus, the goal holding it can give it back,
 * and any other goal offers nothing, since the server refuses focus on a goal that is not active.
 */
export const focusAction = (goal: GoalMeta): "set" | "unset" | null => {
  if (goal.focus) return "unset";
  return goal.status === "active" ? "set" : null;
};

/**
 * The address of a tick: the module, the exercise's place among the module's exercises and the Markdown
 * the screen was built from, so an exercise edited in the file meanwhile is refused instead of guessed.
 */
export const exerciseBody = (
  module: string,
  index: number,
  exercise: GoalExerciseMeta,
  done: boolean,
): GoalExerciseBody => ({ module, index, text: exercise.text, done });

/** The module one step up or down the list from the current one, staying put at either end. */
export const moveSelection = (
  view: GoalView,
  current: string | undefined,
  delta: -1 | 1,
): string | undefined => {
  const index = view.modules.findIndex((module) => module.id === current);
  if (index === -1) return view.modules[0]?.id;
  const next = Math.min(view.modules.length - 1, Math.max(0, index + delta));
  return view.modules[next]?.id;
};

const moduleTitle = (view: GoalView, id: string): string =>
  view.modules.find((module) => module.id === id)?.title ?? id;

/** A step as one phrase: what to do and in which module. */
export const stepText = (
  lang: UiLang,
  view: GoalView,
  step: GoalStep,
): string => {
  const module = moduleTitle(view, step.module);
  if (step.kind === "exercise")
    return translateGoal(lang, "goal.step-exercise", {
      text: step.plain,
      module,
    });
  const topic =
    view.modules
      .find((entry) => entry.id === step.module)
      ?.topics.find((entry) => entry.path === step.topic)?.title ?? step.topic;
  return translateGoal(lang, "goal.step-capture", { topic, module });
};

/** The steps of both lines, or the one calm line that the plan is through. */
export const stepsText = (lang: UiLang, view: GoalView): readonly string[] => {
  const { main, parallel } = view.progress.steps;
  const lines = [
    ...(main === null
      ? [translateGoal(lang, "goal.steps-none")]
      : [
          translateGoal(lang, "goal.step-main", {
            step: stepText(lang, view, main),
          }),
        ]),
    ...(parallel === null
      ? []
      : [
          translateGoal(lang, "goal.step-parallel", {
            step: stepText(lang, view, parallel),
          }),
        ]),
  ];
  return lines;
};

export const coverageText = (lang: UiLang, coverage: GoalCoverage): string =>
  translateGoal(lang, "goal.coverage", {
    captured: coverage.captured,
    count: coverage.total,
  });

/** Memory as a percent, or how many items wait for a first answer; `null` when there is nothing to count. */
export const memoryText = (lang: UiLang, memory: GoalMemory): string | null => {
  if (memory.retrievability !== null)
    return translateGoal(lang, "goal.memory", {
      percent: percent(lang, memory.retrievability),
    });
  return memory.newItems > 0
    ? translateGoal(lang, "goal.new", { count: memory.newItems })
    : null;
};

const dayOf = (
  lang: UiLang,
  at: number,
  timeZone: string,
  year: boolean,
): string =>
  new Intl.DateTimeFormat(lang, {
    day: "numeric",
    month: "long",
    ...(year ? { year: "numeric" } : {}),
    timeZone,
  }).format(at);

/** The horizon as a date in the study timezone; `null` without one. */
export const horizonText = (
  lang: UiLang,
  horizonStart: number | null,
  timeZone: string,
): string | null =>
  horizonStart === null
    ? null
    : translateGoal(lang, "goal.horizon", {
        date: dayOf(lang, horizonStart, timeZone, true),
      });

/**
 * The forecast to the horizon, phrased as the lower bound it is: what stays even if nothing is reviewed
 * until then. A horizon already reached or no answered item gives no forecast and no word about lateness.
 */
export const forecastText = (
  lang: UiLang,
  progress: GoalProgress,
  timeZone: string,
): string | null =>
  progress.forecast === null || progress.horizonStart === null
    ? null
    : translateGoal(lang, "goal.forecast", {
        date: dayOf(lang, progress.horizonStart, timeZone, false),
        percent: percent(lang, progress.forecast),
      });

/** A topic's state in the module panel: planned, archived, new, or when it is due. */
export const topicStateText = (
  lang: UiLang,
  topic: TopicView,
  now: number,
): string => {
  if (!topic.captured) return translateGoal(lang, "goal.planned");
  if (topic.archived) return translateGoal(lang, "goal.topic-archived");
  if (topic.dueAt === null)
    return topic.newItems > 0
      ? translateGoal(lang, "goal.new", { count: topic.newItems })
      : translateGoal(lang, "goal.topic-empty");
  return topic.dueAt <= now
    ? translate(lang, "due.today")
    : translate(lang, "due.in", {
        interval: intervalLabel(lang, topic.dueAt - now),
      });
};
