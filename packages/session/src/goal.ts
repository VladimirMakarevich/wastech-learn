import {
  goalFallbacks,
  type ContentBundle,
  type ContentModel,
  type Goal,
  type GoalMeta,
  type GoalModuleStatus,
  type GoalStatus,
} from "@wastech-learn/core";
import {
  createCalendar,
  retrievabilityAt,
  type ReplayState,
  type Scheduler,
  type SrsConfig,
} from "@wastech-learn/srs";

export interface GoalModuleSource {
  readonly id: string;
  readonly phase: string;
  readonly status: GoalModuleStatus;
  /** Topic paths in the order the module lists them, captured or only planned. */
  readonly topics: readonly string[];
  readonly exercises: readonly {
    readonly text: string;
    /** The text without Markdown marks, for a step line. */
    readonly plain: string;
    readonly done: boolean;
  }[];
}

/**
 * The part of a goal its progress reads. The chat tools read the content model and the app reads the
 * bundle; both go through this one shape, so a goal shows the same numbers and steps in either.
 */
export interface GoalSource {
  readonly slug: string;
  readonly status: GoalStatus;
  readonly focus: boolean;
  readonly horizon: string | null;
  readonly phases: readonly {
    readonly id: string;
    readonly parallel: boolean;
  }[];
  /** In the order of the phases, then `NN`, a module of an unknown phase last: as the model and the bundle keep them. */
  readonly modules: readonly GoalModuleSource[];
}

/** The topics and cards a goal's progress counts. */
export interface GoalContent {
  readonly topics: readonly {
    readonly path: string;
    readonly status: string;
  }[];
  readonly cards: readonly {
    readonly topic: string;
    readonly status: string;
    readonly items: readonly string[];
  }[];
}

export interface GoalCoverage {
  readonly captured: number;
  readonly total: number;
}

export interface GoalMemory {
  /** Mean retrievability at `now` of the reviewed items, each item once; `null` while none was reviewed. */
  readonly retrievability: number | null;
  /**
   * Mean retrievability of the same items at the start of the horizon day if nothing is reviewed until
   * then: a lower bound. `null` without a horizon that starts after `now` or without reviewed items.
   */
  readonly forecast: number | null;
  readonly reviewedItems: number;
  /** Items never reviewed: what the screens show as "N new" instead of a retrievability. */
  readonly newItems: number;
}

export interface GoalTopicProgress extends GoalMemory {
  readonly path: string;
  /** A topic with this path is in the content; an archived one still counts as captured. */
  readonly captured: boolean;
  /** An archived topic is captured but, as in the queue, none of its items count. */
  readonly archived: boolean;
  /** The earliest due date of its reviewed items in epoch milliseconds, `null` when none. */
  readonly dueAt: number | null;
}

export interface GoalModuleProgress extends GoalMemory {
  readonly id: string;
  /** `null` when the passport does not name the module's phase: the module is shown last, "No phase". */
  readonly phase: string | null;
  readonly parallel: boolean;
  /** A draft module is shown but stays out of the goal's coverage, memory and steps. */
  readonly active: boolean;
  readonly coverage: GoalCoverage;
  readonly exercises: { readonly done: number; readonly total: number };
  readonly topics: readonly GoalTopicProgress[];
}

export type GoalStep =
  | {
      readonly kind: "capture";
      readonly module: string;
      readonly topic: string;
    }
  | {
      readonly kind: "exercise";
      readonly module: string;
      /** 0-based position among the module's exercises: with the text, the address a writer checks. */
      readonly index: number;
      readonly text: string;
      /** The same text without Markdown marks, for a step line that is not rendered. */
      readonly plain: string;
    };

export interface GoalSteps {
  /** The next step of the phases that are not parallel; `null` when all is captured and ticked. */
  readonly main: GoalStep | null;
  /** The next step of all parallel phases together; `null` when there is none. */
  readonly parallel: GoalStep | null;
}

export interface GoalProgress extends GoalMemory {
  readonly slug: string;
  readonly coverage: GoalCoverage;
  /** Epoch milliseconds the horizon day starts at, `null` without a horizon. */
  readonly horizonStart: number | null;
  readonly modules: readonly GoalModuleProgress[];
  readonly steps: GoalSteps;
}

/** The content model's goal in the shape its progress reads. */
export const toGoalSource = (goal: Goal): GoalSource => {
  const { frontMatter } = goal.index;
  return {
    slug: goal.slug,
    status: frontMatter.status,
    focus: frontMatter.focus === true,
    horizon: frontMatter.horizon ?? null,
    phases: frontMatter.phases.map((phase) => ({
      id: phase.id,
      parallel: phase.parallel === true,
    })),
    modules: goal.modules.map((module) => ({
      id: module.id,
      phase: module.frontMatter.phase,
      status: module.frontMatter.status,
      topics: module.topics.map((topic) => topic.path),
      exercises: module.exercises.map((exercise) => ({
        text: exercise.text,
        plain: exercise.plain,
        done: exercise.done,
      })),
    })),
  };
};

/** The bundle's goal in the same shape. */
export const bundleGoalSource = (goal: GoalMeta): GoalSource => ({
  slug: goal.slug,
  status: goal.status,
  focus: goal.focus,
  horizon: goal.horizon,
  phases: goal.phases,
  modules: goal.modules.map((module) => ({
    id: module.id,
    phase: module.phase,
    status: module.status,
    topics: module.topics.map((topic) => topic.path),
    exercises: module.exercises,
  })),
});

/** The content model's topics and cards as a goal's progress counts them. */
export const toGoalContent = (model: ContentModel): GoalContent => ({
  topics: model.topics.map((topic) => ({
    path: topic.path,
    status: topic.index.frontMatter.status,
  })),
  cards: model.cards.map((card) => ({
    topic: card.topic,
    status: card.frontMatter.status,
    items: card.items,
  })),
});

/** The same topics and cards from the bundle the app reads. */
export const bundleGoalContent = (
  bundle: Pick<ContentBundle, "topics" | "cards">,
): GoalContent => ({
  topics: bundle.topics,
  cards: bundle.cards.map((card) => ({
    topic: card.topic,
    status: card.status,
    items: card.variants.map((variant) => `${card.id}:${variant}`),
  })),
});

const unique = (paths: readonly string[]): readonly string[] => [
  ...new Set(paths),
];

/**
 * The topic paths a module or a whole goal covers, in the order of its modules and their `topics`, each
 * once. A draft module is not part of the plan yet, so it adds nothing, and naming one gives no topics.
 * Sessions, the quick look and the chat quiz narrow to these paths, so one rule decides a scope.
 */
export const goalScopeTopics = (
  goal: Pick<GoalSource, "modules">,
  module?: string,
): readonly string[] =>
  unique(
    goal.modules
      .filter(
        (entry) =>
          entry.status === "active" &&
          (module === undefined || entry.id === module),
      )
      .flatMap((entry) => entry.topics),
  );

interface TopicItems {
  readonly captured: boolean;
  readonly archived: boolean;
  /** Review items of its active cards, without suspended ones; empty for an archived topic. */
  readonly items: readonly string[];
}

const topicItems = (
  content: GoalContent,
  state: ReplayState,
): ((path: string) => TopicItems) => {
  const status = new Map(
    content.topics.map((topic) => [topic.path, topic.status]),
  );
  const byTopic = new Map<string, string[]>();
  for (const card of content.cards) {
    if (card.status !== "active") continue;
    const list = byTopic.get(card.topic) ?? [];
    for (const item of card.items)
      if (state.items.get(item)?.suspended !== true) list.push(item);
    byTopic.set(card.topic, list);
  }
  return (path) => {
    const topicStatus = status.get(path);
    const archived = topicStatus === "archived";
    return {
      captured: topicStatus !== undefined,
      archived,
      items: archived ? [] : (byTopic.get(path) ?? []),
    };
  };
};

const mean = (values: readonly number[]): number | null =>
  values.length === 0
    ? null
    : values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * The progress of one goal at `now`: coverage, memory, the forecast to the horizon and the next steps,
 * by topic, module and goal. Nothing of it is stored; the same goal, content, log and `now` give the same
 * result. A topic in several modules counts once for the goal.
 */
export const goalProgress = (
  goal: GoalSource,
  content: GoalContent,
  state: ReplayState,
  scheduler: Scheduler,
  config: Pick<SrsConfig, "timezone" | "dayStartsAt">,
  now: Date,
): GoalProgress => {
  const itemsOf = topicItems(content, state);
  const horizonStart =
    goal.horizon === null
      ? null
      : createCalendar(config.timezone, config.dayStartsAt).day(goal.horizon)
          .start;
  const forecastAt =
    horizonStart !== null && horizonStart > now.getTime()
      ? new Date(horizonStart)
      : null;

  const memory = (items: readonly string[]): GoalMemory => {
    const current: number[] = [];
    const later: number[] = [];
    let newItems = 0;
    for (const item of unique(items)) {
      const itemState = state.items.get(item);
      const r =
        itemState === undefined
          ? null
          : retrievabilityAt(scheduler, itemState, now);
      if (itemState === undefined || r === null) {
        newItems += 1;
        continue;
      }
      current.push(r);
      if (forecastAt !== null)
        later.push(retrievabilityAt(scheduler, itemState, forecastAt) ?? 0);
    }
    return {
      retrievability: mean(current),
      forecast: forecastAt === null ? null : mean(later),
      reviewedItems: current.length,
      newItems,
    };
  };

  const topicProgress = (path: string): GoalTopicProgress => {
    const { captured, archived, items } = itemsOf(path);
    const due = items
      .map((item) => state.items.get(item)?.dueAt ?? null)
      .filter((dueAt) => dueAt !== null);
    return {
      path,
      captured,
      archived,
      dueAt: due.length === 0 ? null : Math.min(...due),
      ...memory(items),
    };
  };

  const unphased =
    goalFallbacks([
      {
        slug: goal.slug,
        status: goal.status,
        focus: goal.focus,
        phases: goal.phases,
        modules: goal.modules,
      },
    ]).unphased.get(goal.slug) ?? new Set<string>();
  const parallelPhases = new Set(
    goal.phases.filter((phase) => phase.parallel).map((phase) => phase.id),
  );

  const coverage = (paths: readonly string[]): GoalCoverage => ({
    captured: paths.filter((path) => itemsOf(path).captured).length,
    total: paths.length,
  });

  const modules = goal.modules.map((module): GoalModuleProgress => {
    const paths = unique(module.topics);
    return {
      id: module.id,
      phase: unphased.has(module.id) ? null : module.phase,
      parallel: parallelPhases.has(module.phase),
      active: module.status === "active",
      coverage: coverage(paths),
      exercises: {
        done: module.exercises.filter((exercise) => exercise.done).length,
        total: module.exercises.length,
      },
      topics: paths.map(topicProgress),
      ...memory(paths.flatMap((path) => itemsOf(path).items)),
    };
  });

  const stepOf = (parallel: boolean): GoalStep | null => {
    for (const module of goal.modules) {
      if (module.status !== "active") continue;
      if (parallelPhases.has(module.phase) !== parallel) continue;
      const topic = module.topics.find((path) => !itemsOf(path).captured);
      if (topic !== undefined)
        return { kind: "capture", module: module.id, topic };
      const index = module.exercises.findIndex((exercise) => !exercise.done);
      const exercise = module.exercises[index];
      if (exercise !== undefined)
        return {
          kind: "exercise",
          module: module.id,
          index,
          text: exercise.text,
          plain: exercise.plain,
        };
    }
    return null;
  };

  const scope = goalScopeTopics(goal);
  return {
    slug: goal.slug,
    coverage: coverage(scope),
    horizonStart,
    modules,
    steps: { main: stepOf(false), parallel: stepOf(true) },
    ...memory(scope.flatMap((path) => itemsOf(path).items)),
  };
};
