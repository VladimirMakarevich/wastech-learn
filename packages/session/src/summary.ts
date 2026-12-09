import {
  loadForecast,
  trueRetention,
  type ForecastDay,
  type RetentionCount,
} from "@wastech-learn/srs";
import { narrowToTopics } from "./deck.js";
import type { SessionContext, SessionState } from "./engine.js";

/** What the end screen shows: what was done, how recall went, and what tomorrow holds. No streaks. */
export interface SessionSummary {
  readonly reviewed: number;
  /** Distinct review items answered: a forgotten card shown again is one card, though two answers. */
  readonly cards: number;
  /** Whole minutes from the start to `now`; at least one once anything was answered. */
  readonly minutes: number;
  /** Answers given in the review phase, young and mature together. */
  readonly retention: RetentionCount;
  /** Items forgotten although the learner was sure: candidates for a card that tells the two apart. */
  readonly confidentMisses: readonly string[];
  readonly tomorrow: ForecastDay | undefined;
}

const MINUTE_MS = 60_000;

export const summarize = (
  context: SessionContext,
  state: SessionState,
  now: Date,
): SessionSummary => {
  const reviewed = state.answers.length;
  const { young, mature } = trueRetention(
    state.answers.map((answer) => ({
      item: answer.entry.item,
      at: answer.at,
      rating: answer.rating,
      phase: answer.phase,
      scheduledDays: answer.scheduledDays,
    })),
    { from: state.startedAt, until: now.getTime() },
  );
  const passed = young.passed + mature.passed;
  const total = young.total + mature.total;
  const misses = state.answers
    .filter((answer) => answer.rating === 1 && answer.confidence === 3)
    .map((answer) => answer.entry.item);
  const [, tomorrow] = loadForecast(
    state.log.state,
    state.deck.cards,
    context.config,
    now,
    2,
  );
  return {
    reviewed,
    cards: new Set(state.answers.map((answer) => answer.entry.item)).size,
    minutes:
      reviewed === 0
        ? 0
        : Math.max(
            1,
            Math.round((now.getTime() - state.startedAt) / MINUTE_MS),
          ),
    retention: { passed, total, rate: total === 0 ? null : passed / total },
    confidentMisses: [...new Set(misses)],
    tomorrow,
  };
};

/**
 * Distinct items answered in the session whose card belongs to one of `topics`: how much of it went to a
 * goal, counted like `cards`. The topic is read from the session's current deck, so a card deleted
 * meanwhile no longer counts.
 */
export const answeredInTopics = (
  state: Pick<SessionState, "answers" | "deck">,
  topics: readonly string[],
): number =>
  new Set(
    narrowToTopics(
      state.answers.map((answer) => answer.entry),
      state.deck,
      topics,
    ).map((entry) => entry.item),
  ).size;
