import { loadForecast } from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import {
  answeredInTopics,
  narrowToTopics,
  rate,
  startSession,
  summarize,
} from "../src/index.js";
import {
  CONFIG,
  NOW,
  at,
  cardIds,
  contextOf,
  deckOf,
  pastReview,
  ulid,
} from "./fixtures.js";

const MINUTE = 60_000;

describe("session summary", () => {
  it("counts answers, minutes, review-phase recall, sure-but-forgotten items and tomorrow", async () => {
    const context = await contextOf();
    const ids = cardIds(4);
    let state = startSession(context, {
      deck: deckOf([...ids.map((id) => ({ id })), { id: "n0000001" }]),
      events: ids.map((id, index) =>
        pastReview(`${id}:main`, at(-40), 3, ulid(index)),
      ),
      mode: { kind: "full" },
      now: NOW,
    });
    const order = [
      state.current!.item,
      ...state.queue.map((entry) => entry.item),
    ];
    const choices = [
      { rating: 1, confidence: 3 },
      { rating: 3, confidence: 3 },
      { rating: 2 },
      { rating: 1, confidence: 2 },
      { rating: 3 },
    ] as const;
    choices.forEach((choice, index) => {
      state = rate(
        context,
        state,
        choice,
        new Date(NOW.getTime() + index * MINUTE),
      ).state;
    });
    const end = new Date(NOW.getTime() + 7 * MINUTE + 20_000);
    const summary = summarize(context, state, end);
    expect(summary.reviewed).toBe(5);
    expect(summary.minutes).toBe(7);
    // Four review-phase answers (the new card's first answer is not one), two of them recalled.
    expect(summary.retention).toEqual({ passed: 2, total: 4, rate: 0.5 });
    expect(summary.confidentMisses).toEqual([order[0]]);
    expect(summary.tomorrow).toEqual(
      loadForecast(state.log.state, state.deck.cards, CONFIG, end, 2)[1],
    );
  });

  it("counts a forgotten card shown again as one card with two answers", async () => {
    const context = await contextOf();
    let state = startSession(context, {
      deck: deckOf([{ id: "c0000001" }]),
      events: [pastReview("c0000001:main", at(-40), 3, ulid(0))],
      mode: { kind: "full" },
      now: NOW,
    });
    state = rate(context, state, { rating: 1 }, NOW).state;
    expect(state.current?.item).toBe("c0000001:main");
    state = rate(
      context,
      state,
      { rating: 3 },
      new Date(NOW.getTime() + MINUTE),
    ).state;
    const summary = summarize(
      context,
      state,
      new Date(NOW.getTime() + 2 * MINUTE),
    );
    expect(summary).toMatchObject({ reviewed: 2, cards: 1 });
  });

  it("is empty but calm before any answer", async () => {
    const context = await contextOf();
    const state = startSession(context, {
      deck: deckOf([{ id: "c0000001" }]),
      events: [],
      mode: { kind: "full" },
      now: NOW,
    });
    expect(summarize(context, state, NOW)).toMatchObject({
      reviewed: 0,
      minutes: 0,
      retention: { passed: 0, total: 0, rate: null },
      confidentMisses: [],
    });
  });

  it("counts the distinct items answered in a goal's topics, and none for no topics", async () => {
    const context = await contextOf();
    const deck = deckOf([
      { id: "c0000001", topic: "dotnet/async-await" },
      { id: "c0000002", topic: "architecture/backpressure" },
      { id: "c0000003", topic: "polish/verbs" },
    ]);
    let state = startSession(context, {
      deck,
      events: ["c0000001", "c0000002", "c0000003"].map((id, index) =>
        pastReview(`${id}:main`, at(-40), 3, ulid(index)),
      ),
      mode: { kind: "full" },
      now: NOW,
    });
    // The first answer forgets the card, so it comes back: two answers, one item.
    const ratings = [1, 3, 3, 3] as const;
    ratings.forEach((rating, index) => {
      state = rate(
        context,
        state,
        { rating },
        new Date(NOW.getTime() + index * 11 * MINUTE),
      ).state;
    });
    expect(state.answers).toHaveLength(4);
    const goal = ["dotnet/async-await", "architecture/backpressure"];
    expect(answeredInTopics(state, goal)).toBe(2);
    expect(answeredInTopics(state, ["polish/verbs"])).toBe(1);
    expect(answeredInTopics(state, [])).toBe(0);
  });
});

describe("narrowing to topics", () => {
  it("keeps the order, drops other topics and unknown cards, and keeps everything without a scope", () => {
    const deck = deckOf([
      { id: "c0000001", topic: "a/one" },
      { id: "c0000002", topic: "b/two" },
      { id: "c0000003", topic: "a/one" },
    ]);
    const entries = ["c0000003", "c0000002", "c0000009", "c0000001"].map(
      (cardId) => ({ cardId }),
    );
    expect(narrowToTopics(entries, deck, ["a/one"])).toEqual([
      { cardId: "c0000003" },
      { cardId: "c0000001" },
    ]);
    expect(narrowToTopics(entries, deck, [])).toEqual([]);
    expect(narrowToTopics(entries, deck, undefined)).toBe(entries);
  });
});
