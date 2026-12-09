import {
  createScheduler,
  replay,
  retrievabilityAt,
  type ReplayEvent,
  type ReplayState,
} from "@wastech-learn/srs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  goalProgress,
  goalScopeTopics,
  type GoalContent,
  type GoalModuleSource,
  type GoalSource,
} from "../src/index.js";
import { CONFIG, NOW, at, ulid } from "./fixtures.js";

const scheduler = await createScheduler(CONFIG);

const BACKPRESSURE = "architecture/backpressure";
const CAPACITY = "architecture/capacity-estimation";
const ASYNC = "dotnet/async-await";
const EVALS = "architecture/evals";

const module = (
  id: string,
  phase: string,
  topics: readonly string[],
  exercises: readonly [string, boolean][],
  status: GoalModuleSource["status"] = "active",
): GoalModuleSource => ({
  id,
  phase,
  status,
  topics,
  exercises: exercises.map(([text, done]) => ({ text, plain: text, done })),
});

/** `fixtures/goals/interview-prep`, written out: session tests never read files. */
const PREP: GoalSource = {
  slug: "interview-prep",
  status: "active",
  focus: true,
  horizon: "2027-02-15",
  phases: [
    { id: "start", parallel: false },
    { id: "core", parallel: false },
    { id: "weekly", parallel: true },
  ],
  modules: [
    module(
      "foundations",
      "start",
      [BACKPRESSURE, CAPACITY],
      [["Draw the buffer between a producer and a consumer", true]],
    ),
    module(
      "runtime",
      "core",
      [ASYNC, BACKPRESSURE],
      [["Walk through a bounded channel in a small console app", false]],
    ),
    module(
      "ai-systems",
      "core",
      [EVALS],
      [["Sketch an evaluation set for a support bot", false]],
      "draft",
    ),
    module(
      "defense",
      "weekly",
      [],
      [["Mock interview: defend the design of a rate limiter", false]],
    ),
  ],
};

const CONTENT: GoalContent = {
  topics: [
    { path: BACKPRESSURE, status: "active" },
    { path: ASYNC, status: "active" },
    { path: "lang-pl/w-restauracji", status: "active" },
  ],
  cards: [
    { topic: BACKPRESSURE, status: "active", items: ["bp1:fwd", "bp1:rev"] },
    { topic: BACKPRESSURE, status: "active", items: ["bp2:main"] },
    { topic: BACKPRESSURE, status: "draft", items: ["bp3:main"] },
    { topic: BACKPRESSURE, status: "retired", items: ["bp4:main"] },
    { topic: ASYNC, status: "active", items: ["aa1:main"] },
    { topic: "lang-pl/w-restauracji", status: "active", items: ["pl1:main"] },
  ],
};

const review = (item: string, days: number, index: number): ReplayEvent => ({
  id: ulid(index),
  ts: at(days).toISOString(),
  kind: "review",
  item,
  rating: 3,
});

const LOG: readonly ReplayEvent[] = [
  review("bp1:fwd", -30, 1),
  review("bp1:fwd", -20, 2),
  review("aa1:main", -12, 3),
  review("bp2:main", -15, 4),
  { id: ulid(5), ts: at(-14).toISOString(), kind: "suspend", item: "bp2:main" },
  review("bp4:main", -10, 6),
  review("pl1:main", -5, 7),
];

const stateOf = (events: readonly ReplayEvent[] = LOG): ReplayState =>
  replay(events, scheduler, CONFIG, NOW);

const progressOf = (
  goal: GoalSource = PREP,
  content: GoalContent = CONTENT,
  state: ReplayState = stateOf(),
  now: Date = NOW,
) => goalProgress(goal, content, state, scheduler, CONFIG, now);

const rAt = (state: ReplayState, item: string, when: Date): number =>
  retrievabilityAt(scheduler, state.items.get(item)!, when)!;

const moduleOf = (
  progress: ReturnType<typeof progressOf>,
  id: string,
): ReturnType<typeof progressOf>["modules"][number] =>
  progress.modules.find((entry) => entry.id === id)!;

describe("goal coverage", () => {
  it("counts captured topics per module and a shared topic once for the goal, without draft modules", () => {
    const progress = progressOf();
    expect(moduleOf(progress, "foundations").coverage).toEqual({
      captured: 1,
      total: 2,
    });
    expect(moduleOf(progress, "runtime").coverage).toEqual({
      captured: 2,
      total: 2,
    });
    expect(progress.coverage).toEqual({ captured: 2, total: 3 });
  });

  it("marks planned topics, keeps the draft module inactive and counts exercises", () => {
    const progress = progressOf();
    const foundations = moduleOf(progress, "foundations");
    expect(
      foundations.topics.map((topic) => [topic.path, topic.captured]),
    ).toEqual([
      [BACKPRESSURE, true],
      [CAPACITY, false],
    ]);
    expect(foundations.exercises).toEqual({ done: 1, total: 1 });
    expect(moduleOf(progress, "ai-systems").active).toBe(false);
    expect(moduleOf(progress, "defense")).toMatchObject({
      parallel: true,
      coverage: { captured: 0, total: 0 },
      retrievability: null,
      newItems: 0,
    });
  });
});

describe("goal memory", () => {
  it("averages the retrievability of reviewed items of active cards, a shared topic once, suspended items left out", () => {
    const state = stateOf();
    const progress = progressOf(PREP, CONTENT, state);
    const fwd = rAt(state, "bp1:fwd", NOW);
    const async = rAt(state, "aa1:main", NOW);
    expect(progress.retrievability).toBe((fwd + async) / 2);
    expect(progress.reviewedItems).toBe(2);
    expect(progress.newItems).toBe(1);

    const backpressure = moduleOf(progress, "foundations").topics[0]!;
    expect(backpressure).toMatchObject({
      retrievability: fwd,
      reviewedItems: 1,
      newItems: 1,
      dueAt: state.items.get("bp1:fwd")!.dueAt,
    });
    expect(moduleOf(progress, "runtime").retrievability).toBe(
      (async + fwd) / 2,
    );
  });

  it("counts an archived topic as captured but none of its items", () => {
    const state = stateOf();
    const archived: GoalContent = {
      ...CONTENT,
      topics: CONTENT.topics.map((topic) =>
        topic.path === ASYNC ? { ...topic, status: "archived" } : topic,
      ),
    };
    const progress = progressOf(PREP, archived, state);
    expect(progress.coverage).toEqual({ captured: 2, total: 3 });
    expect(progress.retrievability).toBe(rAt(state, "bp1:fwd", NOW));
    expect(progress.reviewedItems).toBe(1);
    const runtime = moduleOf(progress, "runtime");
    expect(runtime.topics[0]).toMatchObject({
      path: ASYNC,
      captured: true,
      archived: true,
      retrievability: null,
      newItems: 0,
      dueAt: null,
    });
  });

  it("shows no retrievability without reviews, only the number of new items", () => {
    const progress = progressOf(PREP, CONTENT, stateOf([]));
    expect(progress).toMatchObject({
      retrievability: null,
      forecast: null,
      reviewedItems: 0,
      newItems: 4,
    });
  });

  it("counts an item reset to new as new again", () => {
    const reset: ReplayEvent = {
      id: ulid(8),
      ts: at(-1).toISOString(),
      kind: "reset",
      item: "aa1:main",
    };
    const progress = progressOf(PREP, CONTENT, stateOf([...LOG, reset]));
    expect(progress.reviewedItems).toBe(1);
    expect(progress.newItems).toBe(2);
  });
});

describe("goal forecast", () => {
  it("averages the retrievability of the same items at the start of the horizon day", () => {
    const state = stateOf();
    const progress = progressOf(PREP, CONTENT, state);
    // 04:00 in Warsaw in winter is 03:00 UTC.
    const start = new Date("2027-02-15T03:00:00.000Z");
    expect(progress.horizonStart).toBe(start.getTime());
    expect(progress.forecast).toBe(
      (rAt(state, "bp1:fwd", start) + rAt(state, "aa1:main", start)) / 2,
    );
    expect(progress.forecast!).toBeLessThan(progress.retrievability!);
  });

  it("gives no forecast when the horizon day has started or there is no horizon", () => {
    // NOW is 10:00 in Warsaw: today's day started at 04:00.
    expect(progressOf({ ...PREP, horizon: "2026-11-26" })).toMatchObject({
      forecast: null,
      horizonStart: Date.parse("2026-11-26T03:00:00.000Z"),
    });
    expect(progressOf({ ...PREP, horizon: "2026-10-01" }).forecast).toBeNull();
    expect(progressOf({ ...PREP, horizon: null })).toMatchObject({
      forecast: null,
      horizonStart: null,
    });
    expect(
      progressOf({ ...PREP, horizon: "2026-11-27" }).forecast,
    ).not.toBeNull();
  });

  it("is never above the retrievability at now, for any log and horizon ahead", () => {
    const items = ["bp1:fwd", "bp1:rev", "bp2:main", "aa1:main"];
    const event = fc.record({
      item: fc.constantFrom(...items),
      day: fc.integer({ min: -200, max: 0 }),
      minute: fc.integer({ min: 0, max: 1439 }),
      kind: fc.constantFrom("review", "review", "review", "reset", "suspend"),
      rating: fc.constantFrom(1, 2, 3, 4),
    });
    fc.assert(
      fc.property(
        fc.array(event, { maxLength: 30 }),
        fc.integer({ min: 1, max: 800 }),
        (drawn, ahead) => {
          const events: ReplayEvent[] = drawn.map((entry, index) => ({
            id: ulid(index + 1),
            ts: new Date(
              at(entry.day).getTime() + entry.minute * 60_000 - 86_400_000,
            ).toISOString(),
            kind: entry.kind,
            item: entry.item,
            ...(entry.kind === "review" ? { rating: entry.rating } : {}),
          }));
          const horizon = at(ahead).toISOString().slice(0, 10);
          const progress = progressOf(
            { ...PREP, horizon },
            CONTENT,
            stateOf(events),
          );
          if (progress.retrievability === null)
            return progress.forecast === null;
          // A reviewed item and a horizon ahead always give a forecast, so a missing one fails here.
          return (
            progress.forecast !== null &&
            progress.forecast <= progress.retrievability
          );
        },
      ),
      // A fixed seed keeps the suite deterministic; widen the search locally by changing it.
      { numRuns: 150, seed: 20_261_209 },
    );
  });
});

describe("goal steps", () => {
  const captured = (content: GoalContent, path: string): GoalContent => ({
    ...content,
    topics: [...content.topics, { path, status: "active" }],
  });
  const ticked = (goal: GoalSource, id: string): GoalSource => ({
    ...goal,
    modules: goal.modules.map((entry) =>
      entry.id === id
        ? {
            ...entry,
            exercises: entry.exercises.map((exercise) => ({
              ...exercise,
              done: true,
            })),
          }
        : entry,
    ),
  });

  it("captures the first planned topic on the main line and takes the parallel exercise", () => {
    expect(progressOf().steps).toEqual({
      main: { kind: "capture", module: "foundations", topic: CAPACITY },
      parallel: {
        kind: "exercise",
        module: "defense",
        index: 0,
        text: "Mock interview: defend the design of a rate limiter",
        plain: "Mock interview: defend the design of a rate limiter",
      },
    });
  });

  it("moves to the next module's exercise once the topic is captured, then runs out", () => {
    const content = captured(CONTENT, CAPACITY);
    expect(progressOf(PREP, content).steps.main).toEqual({
      kind: "exercise",
      module: "runtime",
      index: 0,
      text: "Walk through a bounded channel in a small console app",
      plain: "Walk through a bounded channel in a small console app",
    });
    const done = progressOf(ticked(PREP, "runtime"), content).steps;
    // The draft module's planned topic and exercise are never a step.
    expect(done.main).toBeNull();
    expect(done.parallel).not.toBeNull();
    expect(
      progressOf(ticked(ticked(PREP, "runtime"), "defense"), content).steps,
    ).toEqual({ main: null, parallel: null });
  });

  it("puts a module of an unknown phase on the main line, after the others, with no phase", () => {
    const goal: GoalSource = {
      ...ticked(PREP, "runtime"),
      modules: [
        ...ticked(PREP, "runtime").modules,
        module("extra", "later", [], [["Read a postmortem", false]]),
      ],
    };
    const progress = progressOf(goal, captured(CONTENT, CAPACITY));
    expect(moduleOf(progress, "extra")).toMatchObject({
      phase: null,
      parallel: false,
    });
    expect(moduleOf(progress, "runtime").phase).toBe("core");
    expect(progress.steps.main).toEqual({
      kind: "exercise",
      module: "extra",
      index: 0,
      text: "Read a postmortem",
      plain: "Read a postmortem",
    });
  });
});

describe("goal scope", () => {
  it("lists the topics of active modules in module order, each once", () => {
    expect(goalScopeTopics(PREP)).toEqual([BACKPRESSURE, CAPACITY, ASYNC]);
  });

  it("narrows to one module, and gives nothing for a draft or unknown module", () => {
    expect(goalScopeTopics(PREP, "runtime")).toEqual([ASYNC, BACKPRESSURE]);
    expect(goalScopeTopics(PREP, "ai-systems")).toEqual([]);
    expect(goalScopeTopics(PREP, "missing")).toEqual([]);
  });
});

describe("goal progress determinism", () => {
  it("gives byte-identical progress for the same goal, content, log and now", () => {
    const first = JSON.stringify(progressOf(PREP, CONTENT, stateOf()));
    const second = JSON.stringify(
      progressOf(PREP, CONTENT, stateOf([...LOG].reverse())),
    );
    expect(second).toBe(first);
  });
});
