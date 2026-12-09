import type { ContentBundle } from "@wastech-learn/core";
import { buildQueue } from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import {
  captureCommand,
  exerciseBody,
  focusAction,
  forecastText,
  goalHasCards,
  goalsOverview,
  goalView,
  horizonText,
  memoryText,
  moduleHasCards,
  moveSelection,
  selectedModule,
  stepsText,
  topicStateText,
} from "../src/app/screens/goal/goal-model";
import {
  exercise,
  goal,
  GOALS,
  NOW,
  PREP,
  REVIEWED,
  snapshot,
} from "./goal-fixtures";
import { goalScope, newWaitingInScope } from "../src/app/session/goal-scope";
import { BUNDLE, CONFIG } from "./snapshot";

describe("goals list", () => {
  it("puts the goal in focus first among the active ones, then drafts, then done before archived", async () => {
    const overview = goalsOverview(await snapshot(GOALS));
    expect(overview.active.map((row) => row.slug)).toEqual([
      "prep",
      "c-active",
    ]);
    expect(overview.drafts.map((row) => row.slug)).toEqual(["b-draft"]);
    expect(overview.rest.map((row) => row.slug)).toEqual([
      "a-done",
      "z-archived",
    ]);
  });

  it("counts a goal's coverage without its draft module, and its new items before any answer", async () => {
    const [prep] = goalsOverview(await snapshot([PREP])).active;
    expect(prep?.coverage).toEqual({ captured: 2, total: 3 });
    expect(prep?.memory.retrievability).toBeNull();
    expect(prep?.memory.newItems).toBe(3);
  });

  it("is empty without goals", async () => {
    expect(goalsOverview(await snapshot([]))).toEqual({
      active: [],
      drafts: [],
      rest: [],
    });
  });
});

describe("goal screen", () => {
  it("groups the modules by phase, a draft last in its phase and an unknown phase at the end", async () => {
    const view = goalView(await snapshot([PREP]), PREP);
    expect(
      view.phases.map((phase) => [
        phase.id,
        phase.parallel,
        phase.modules.map((entry) => entry.id),
      ]),
    ).toEqual([
      ["start", false, ["basics"]],
      ["core", false, ["runtime", "ai"]],
      ["weekly", true, ["defense"]],
      [null, false, ["stray"]],
    ]);
    expect(view.modules.map((entry) => entry.id)).toEqual([
      "basics",
      "runtime",
      "ai",
      "defense",
      "stray",
    ]);
    expect(view.modules.find((entry) => entry.id === "ai")?.draft).toBe(true);
  });

  it("gives a planned topic the capture command and a captured one none", async () => {
    const view = goalView(await snapshot([PREP]), PREP);
    const [flow, capacity] = view.modules[0]?.topics ?? [];
    expect(flow).toMatchObject({
      title: "Flow",
      captured: true,
      captureCommand: null,
    });
    expect(capacity).toMatchObject({
      title: "Capacity",
      captured: false,
      captureCommand: "/learn-capture arch/capacity goal=prep module=basics",
    });
    expect(
      view.modules.find((entry) => entry.id === "ai")?.topics[0]?.title,
    ).toBe("arch/evals");
    expect(captureCommand("g", "m", "d/t")).toBe(
      "/learn-capture d/t goal=g module=m",
    );
  });

  it("opens on the module of the main step, keeps a module asked for, and walks the list without wrapping", async () => {
    const view = goalView(await snapshot([PREP]), PREP);
    expect(selectedModule(view, undefined)?.id).toBe("basics");
    expect(selectedModule(view, "defense")?.id).toBe("defense");
    expect(selectedModule(view, "gone")?.id).toBe("basics");
    expect(moveSelection(view, "basics", 1)).toBe("runtime");
    expect(moveSelection(view, "basics", -1)).toBe("basics");
    expect(moveSelection(view, "stray", 1)).toBe("stray");
    expect(moveSelection(view, undefined, 1)).toBe("basics");
  });

  it("opens on the parallel step's module when the main line is through", async () => {
    const done = goal({
      ...PREP,
      modules: PREP.modules.map((entry) => ({
        ...entry,
        topics: entry.topics.map((topic) => ({ ...topic, captured: true })),
        exercises:
          entry.id === "defense"
            ? entry.exercises
            : entry.exercises.map((item) => ({ ...item, done: true })),
      })),
    });
    const bundleTopics = [
      ...BUNDLE.topics,
      { ...BUNDLE.topics[0], path: "arch/capacity", cards: [] },
    ] as ContentBundle["topics"];
    const base = await snapshot([done]);
    const view = goalView(
      { ...base, bundle: { ...base.bundle, topics: bundleTopics } },
      done,
    );
    expect(view.progress.steps.main).toBeNull();
    expect(selectedModule(view, undefined)?.id).toBe("defense");
    expect(stepsText("en", view)).toEqual([
      "Everything in the plan is captured and ticked",
      "Alongside: exercise “Mock interview” · Defense",
    ]);
  });
});

describe("goal texts", () => {
  it("phrase an exercise step without its Markdown marks", async () => {
    const marked = goal({
      ...PREP,
      modules: PREP.modules.map((entry) =>
        entry.id === "defense"
          ? {
              ...entry,
              exercises: [
                exercise(
                  "Defend **the design** of `rate-limiter`",
                  false,
                  "Defend the design of rate-limiter",
                ),
              ],
            }
          : entry,
      ),
    });
    const view = goalView(await snapshot([marked]), marked);
    expect(view.progress.steps.parallel).toMatchObject({
      text: "Defend **the design** of `rate-limiter`",
    });
    expect(stepsText("en", view)[1]).toBe(
      "Alongside: exercise “Defend the design of rate-limiter” · Defense",
    );
  });

  it("phrase both steps with their modules", async () => {
    const view = goalView(await snapshot([PREP]), PREP);
    expect(stepsText("en", view)).toEqual([
      "Next: capture the topic “Capacity” · Basics",
      "Alongside: exercise “Mock interview” · Defense",
    ]);
    expect(stepsText("ru", view)[0]).toBe(
      "Следующий шаг: захватить тему «Capacity» · Basics",
    );
  });

  it("show new items before any answer and a percent after one, with the forecast as a lower bound", async () => {
    const before = goalView(await snapshot([PREP]), PREP);
    expect(memoryText("en", before.progress)).toBe("3 new");
    expect(forecastText("en", before.progress, CONFIG.timezone)).toBeNull();

    const after = goalView(await snapshot([PREP], REVIEWED), PREP);
    expect(memoryText("en", after.progress)).toMatch(/^memory \d+%$/);
    expect(forecastText("en", after.progress, CONFIG.timezone)).toMatch(
      /^even without reviews, ≈ \d+% by February 15$/,
    );
    expect(forecastText("ru", after.progress, CONFIG.timezone)).toMatch(
      /^даже без повторений к 15 февраля ≈ \d+\s?%$/,
    );
    expect(
      horizonText("en", after.progress.horizonStart, CONFIG.timezone),
    ).toBe("by February 15, 2027");
  });

  it("say nothing about a horizon already reached", async () => {
    const late = goalView(
      await snapshot([PREP], REVIEWED, new Date("2027-03-01T09:00:00.000Z")),
      PREP,
    );
    expect(forecastText("en", late.progress, CONFIG.timezone)).toBeNull();
    expect(horizonText("en", null, CONFIG.timezone)).toBeNull();
  });

  it("name a topic planned, new, archived, empty or by when it is due", async () => {
    const view = goalView(await snapshot([PREP], REVIEWED), PREP);
    const now = NOW.getTime();
    const [flow, capacity] = view.modules[0]?.topics ?? [];
    const words = view.modules[1]?.topics[0];
    if (flow === undefined || capacity === undefined || words === undefined)
      throw new Error("missing topics");
    expect(topicStateText("en", capacity, now)).toBe("planned");
    expect(topicStateText("en", words, now)).toBe("1 new");
    expect(topicStateText("en", flow, now)).toMatch(/^(today|in .+)$/);
    expect(topicStateText("en", { ...flow, dueAt: now - 1 }, now)).toBe(
      "today",
    );
    expect(topicStateText("en", { ...flow, archived: true }, now)).toBe(
      "archived",
    );
    expect(
      topicStateText("en", { ...words, dueAt: null, newItems: 0 }, now),
    ).toBe("no cards yet");
  });
});

describe("goal actions", () => {
  it("offer a session and a quick look only where a captured topic of the plan is", async () => {
    const view = goalView(await snapshot([PREP]), PREP);
    const has = (id: string): boolean | undefined => {
      const found = view.modules.find((entry) => entry.id === id);
      return found === undefined ? undefined : moduleHasCards(found);
    };
    expect(has("basics")).toBe(true);
    expect(has("runtime")).toBe(true);
    // A draft is not part of the plan; a module without captured topics has no cards.
    expect(has("ai")).toBe(false);
    expect(has("defense")).toBe(false);
    expect(goalHasCards(view)).toBe(true);
    expect(goalHasCards({ modules: [] })).toBe(false);
  });

  it("scope a session to a module's or the goal's topics, and to nothing for a stale link", () => {
    expect(goalScope([PREP], "prep", undefined)?.topics).toEqual([
      "arch/flow",
      "arch/capacity",
      "lang-pl/words",
    ]);
    expect(goalScope([PREP], "prep", "runtime")).toMatchObject({
      goal: { slug: "prep" },
      module: { id: "runtime" },
      topics: ["lang-pl/words", "arch/flow"],
    });
    expect(goalScope([PREP], "prep", "ai")?.topics).toEqual([]);
    expect(goalScope([PREP], "prep", "gone")).toBeUndefined();
    expect(goalScope([PREP], "other", undefined)).toBeUndefined();
    expect(goalScope(undefined, "prep", undefined)).toBeUndefined();
  });

  it("count the new cards of a scope that today's queue leaves for the next days", async () => {
    const library = await snapshot([PREP], REVIEWED);
    // No new cards today in any domain: of `arch/flow`'s two cards only the one never reviewed waits.
    const config = {
      ...CONFIG,
      limits: {
        ...CONFIG.limits,
        default: { newPerDay: 0, reviewsPerDay: 150 },
      },
    };
    const { entries } = buildQueue(
      library.state,
      library.deck.cards,
      config,
      NOW,
      { mode: { kind: "full" }, estimates: library.estimates },
    );
    expect(newWaitingInScope(library, entries, ["arch/flow"])).toBe(1);
    expect(
      newWaitingInScope(library, entries, ["arch/flow", "lang-pl/words"]),
    ).toBe(2);
    expect(newWaitingInScope(library, [], [])).toBe(0);
    const open = buildQueue(library.state, library.deck.cards, CONFIG, NOW, {
      mode: { kind: "full" },
      estimates: library.estimates,
    }).entries;
    expect(newWaitingInScope(library, open, ["arch/flow"])).toBe(0);
  });

  it("offer the focus to an active goal, take it back from the goal holding it, and offer nothing else", () => {
    expect(focusAction(PREP)).toBe("unset");
    expect(focusAction(goal({ slug: "a" }))).toBe("set");
    for (const status of ["draft", "done", "archived"] as const)
      expect(focusAction(goal({ slug: "a", status }))).toBeNull();
  });

  it("address a tick by module, place and the Markdown the screen was built from", () => {
    expect(
      exerciseBody(
        "runtime",
        2,
        exercise("Walk `through`", false, "Walk through"),
        true,
      ),
    ).toEqual({
      module: "runtime",
      index: 2,
      text: "Walk `through`",
      done: true,
    });
  });
});
