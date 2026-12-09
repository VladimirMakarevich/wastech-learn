import type {
  ContentBundle,
  GoalMeta,
  GoalModuleMeta,
  ReviewEvent,
} from "@wastech-learn/core";
import { deckFromBundle } from "@wastech-learn/session";
import { createScheduler, replay } from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import type { LibrarySnapshot } from "../src/app/data/snapshot";
import {
  captureCommand,
  forecastText,
  goalsOverview,
  goalView,
  horizonText,
  memoryText,
  moveSelection,
  selectedModule,
  stepsText,
  topicStateText,
} from "../src/app/screens/goal/goal-model";
import { BUNDLE, CONFIG, review } from "./snapshot";

const NOW = new Date("2026-11-26T09:00:00.000Z");

const module = (
  fields: Pick<GoalModuleMeta, "id" | "order" | "phase"> &
    Partial<GoalModuleMeta>,
): GoalModuleMeta => ({
  status: "active",
  title: fields.id,
  outcomeHtml: "",
  topics: [],
  exercises: [],
  file: `goals/prep/modules/0${String(fields.order)}-${fields.id}.md`,
  ...fields,
});

const exercise = (text: string, done: boolean, plain = text) => ({
  text,
  plain,
  html: text,
  done,
  doneOn: done ? "2026-11-20" : null,
});

const goal = (
  fields: Pick<GoalMeta, "slug"> & Partial<GoalMeta>,
): GoalMeta => ({
  title: fields.slug,
  lang: "en",
  status: "active",
  focus: false,
  created: "2026-11-01",
  horizon: null,
  origin: "manual",
  phases: [],
  whyHtml: "",
  readyWhenHtml: "",
  rhythmHtml: "",
  modules: [],
  file: `goals/${fields.slug}/index.md`,
  ...fields,
});

/**
 * Phases `start`, `core` and a parallel `weekly`. In `core` the draft `ai` has the lower number but is
 * shown after `runtime`; `stray` names a phase the passport lacks. `arch/capacity` and `arch/evals` are
 * planned.
 */
const PREP = goal({
  slug: "prep",
  title: "Prep",
  focus: true,
  horizon: "2027-02-15",
  phases: [
    { id: "start", title: "Start", parallel: false },
    { id: "core", title: "Core", parallel: false },
    { id: "weekly", title: "Weekly", parallel: true },
  ],
  modules: [
    module({
      id: "basics",
      order: 1,
      phase: "start",
      title: "Basics",
      topics: [
        { path: "arch/flow", captured: true, title: "Flow" },
        { path: "arch/capacity", captured: false, title: "Capacity" },
      ],
      exercises: [exercise("Draw the buffer", true)],
    }),
    module({
      id: "ai",
      order: 2,
      phase: "core",
      status: "draft",
      topics: [{ path: "arch/evals", captured: false, title: null }],
    }),
    module({
      id: "runtime",
      order: 3,
      phase: "core",
      title: "Runtime",
      topics: [
        { path: "lang-pl/words", captured: true, title: "Words" },
        { path: "arch/flow", captured: true, title: "Flow" },
      ],
      exercises: [exercise("Walk through a channel", false)],
    }),
    module({
      id: "defense",
      order: 4,
      phase: "weekly",
      title: "Defense",
      exercises: [exercise("Mock interview", false)],
    }),
    module({ id: "stray", order: 5, phase: "later" }),
  ],
});

const GOALS: readonly GoalMeta[] = [
  goal({ slug: "a-done", status: "done" }),
  goal({ slug: "b-draft", status: "draft" }),
  goal({ slug: "c-active" }),
  PREP,
  goal({ slug: "z-archived", status: "archived" }),
];

const snapshot = async (
  goals: readonly GoalMeta[],
  events: readonly ReviewEvent[] = [],
  now = NOW,
): Promise<LibrarySnapshot> => {
  const bundle: ContentBundle = { ...BUNDLE, goals };
  const scheduler = await createScheduler(CONFIG);
  return {
    now,
    bundle,
    context: { scheduler, config: CONFIG },
    deck: deckFromBundle(bundle),
    events,
    state: replay(events, scheduler, CONFIG, now),
    estimates: { byType: { basic: 8_000 } },
    answeredHash: new Map(),
  };
};

const REVIEWED = [
  review(
    "a0000001:main",
    "2026-11-20T09:00:00.000Z",
    "01KB0000000000000000000001",
  ),
];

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
