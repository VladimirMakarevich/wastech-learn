import type { ContentLang } from "@wastech-learn/core";
import {
  bundleGoalContent,
  bundleGoalSource,
  goalProgress,
  toReplayEvents,
  type GoalCoverage,
} from "@wastech-learn/session";
import {
  buildQueue,
  comebackDays,
  comebackStatus,
  loadForecast,
  type ForecastDay,
  type Queue,
} from "@wastech-learn/srs";
import type { LibrarySnapshot } from "../../data/snapshot";

export interface TopicRow {
  readonly path: string;
  readonly title: string;
  readonly lang: string;
  readonly cards: number;
  readonly due: number;
  /** One point per card: the mean retrievability of its items, `null` while all are new. */
  readonly points: readonly (number | null)[];
  readonly archived: boolean;
}

export interface DomainGroup {
  readonly id: string;
  readonly topics: readonly TopicRow[];
}

/** The next step of the goal in focus as Home names it: the topic's title or the exercise's plain text. */
export type FocusStep =
  | { readonly kind: "capture"; readonly topic: string }
  | { readonly kind: "exercise"; readonly text: string };

/** The one line about the goal in focus under the day's summary. */
export interface FocusGoalRow {
  readonly slug: string;
  readonly title: string;
  readonly lang: ContentLang;
  readonly coverage: GoalCoverage;
  /** The main line's step, the parallel line's when the main one is through, `null` when both are. */
  readonly step: FocusStep | null;
  readonly line: "main" | "parallel";
}

export interface HomeModel {
  readonly queue: Queue;
  readonly newByDomain: readonly {
    readonly domain: string;
    readonly count: number;
  }[];
  readonly newPaused: boolean;
  readonly forecast: readonly ForecastDay[];
  /** Set after a pause of more than three study days: greet with a plan instead of a count. */
  readonly comeback:
    { readonly days: number; readonly sessionMinutes: number } | undefined;
  readonly domains: readonly DomainGroup[];
  /** Archived topics, out of the domains and the queue; Home lists them only when asked. */
  readonly archived: readonly TopicRow[];
  /** `undefined` without a goal in focus: then Home has no goal line at all. */
  readonly focusGoal: FocusGoalRow | undefined;
}

/**
 * The domains with their active topics, and the archived topics apart: a domain whose topics are all
 * archived drops out of the list instead of showing an empty group.
 */
const groupTopics = (
  domains: readonly {
    readonly id: string;
    readonly topics: readonly string[];
  }[],
  row: (path: string) => readonly TopicRow[],
): {
  readonly domains: readonly DomainGroup[];
  readonly archived: readonly TopicRow[];
} => {
  const all = domains.map((domain) => ({
    id: domain.id,
    rows: domain.topics.flatMap(row),
  }));
  return {
    domains: all
      .map((domain) => ({
        id: domain.id,
        topics: domain.rows.filter((topic) => !topic.archived),
      }))
      .filter((domain) => domain.topics.length > 0),
    archived: all.flatMap((domain) =>
      domain.rows.filter((topic) => topic.archived),
    ),
  };
};

/**
 * The goal in focus with its coverage and the one step that comes next, by the same rule as its Roadmap.
 * The bundle already settled which goal holds the focus, an active one at most.
 */
export const focusGoalRow = (
  snapshot: LibrarySnapshot,
): FocusGoalRow | undefined => {
  const goal = snapshot.bundle.goals?.find(
    (candidate) => candidate.focus && candidate.status === "active",
  );
  if (goal === undefined) return undefined;
  const progress = goalProgress(
    bundleGoalSource(goal),
    bundleGoalContent(snapshot.bundle),
    snapshot.state,
    snapshot.context.scheduler,
    snapshot.context.config,
    snapshot.now,
  );
  const { main, parallel } = progress.steps;
  const next = main ?? parallel;
  let step: FocusStep | null = null;
  if (next?.kind === "exercise") step = { kind: "exercise", text: next.plain };
  else if (next?.kind === "capture") {
    const title = goal.modules
      .find((module) => module.id === next.module)
      ?.topics.find((topic) => topic.path === next.topic)?.title;
    step = { kind: "capture", topic: title ?? next.topic };
  }
  return {
    slug: goal.slug,
    title: goal.title,
    lang: goal.lang,
    coverage: progress.coverage,
    step,
    line: main === null && parallel !== null ? "parallel" : "main",
  };
};

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Everything Home shows, from the replayed log: the day's queue and its minutes, new cards by domain, the
 * week's load, the plan to come back after a break, and the topics with their memory and what is due.
 */
export const homeModel = (snapshot: LibrarySnapshot): HomeModel => {
  const { state, deck, context, now, estimates, bundle } = snapshot;
  const { config } = context;
  const queue = buildQueue(state, deck.cards, config, now, {
    mode: { kind: "full" },
    estimates,
  });
  const fresh = new Map<string, number>();
  for (const entry of queue.entries)
    if (entry.kind === "new")
      fresh.set(entry.domain, (fresh.get(entry.domain) ?? 0) + 1);
  const dueByCard = new Map<string, number>();
  for (const entry of queue.entries)
    dueByCard.set(entry.cardId, (dueByCard.get(entry.cardId) ?? 0) + 1);
  // From the bundle, not the queue deck: the deck leaves archived topics out, and their rows must still
  // show what the learner remembers of them.
  const itemsByCard = new Map(
    bundle.cards.map((card) => [
      card.id,
      card.variants.map((variant) => `${card.id}:${variant}`),
    ]),
  );
  const topics = new Map(bundle.topics.map((topic) => [topic.path, topic]));
  const status = comebackStatus(toReplayEvents(snapshot.events), config, now);
  return {
    queue,
    newByDomain: [...fresh]
      .sort(([a], [b]) => a.localeCompare(b, "en"))
      .map(([domain, count]) => ({ domain, count })),
    newPaused: queue.policies.some((policy) => policy.paused),
    forecast: loadForecast(state, deck.cards, config, now, 7, estimates),
    comeback: status.returning
      ? {
          days: comebackDays(
            queue.estimateMinutes,
            config.limits.sessionMinutes,
          ),
          sessionMinutes: config.limits.sessionMinutes,
        }
      : undefined,
    ...groupTopics(bundle.domains, (path) => {
      const topic = topics.get(path);
      if (topic === undefined) return [];
      return [
        {
          path,
          title: topic.title,
          lang: topic.lang,
          cards: topic.cards.length,
          due: topic.cards.reduce(
            (sum, id) => sum + (dueByCard.get(id) ?? 0),
            0,
          ),
          points: topic.cards.map((id) => {
            const known = (itemsByCard.get(id) ?? []).flatMap((item) => {
              const r = state.items.get(item)?.retrievability;
              return r === null || r === undefined ? [] : [r];
            });
            return known.length === 0 ? null : mean(known);
          }),
          archived: topic.status === "archived",
        },
      ];
    }),
    focusGoal: focusGoalRow(snapshot),
  };
};
