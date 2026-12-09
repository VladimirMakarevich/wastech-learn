import { deckFromBundle } from "@wastech-learn/session";
import { describe, expect, it } from "vitest";
import type { ContentBundle } from "@wastech-learn/core";
import { homeModel } from "../src/app/screens/home/home-model";
import { exercise, goal, PREP, snapshot } from "./goal-fixtures";
import { BUNDLE, review, snapshotAt } from "./snapshot";

describe("home model", () => {
  it("counts the day's queue, new cards by domain and what each topic has due", async () => {
    const events = [
      review(
        "a0000001:main",
        "2026-10-01T09:00:00.000Z",
        "01KB0000000000000000000001",
      ),
    ];
    const model = homeModel(
      await snapshotAt(new Date("2026-11-26T09:00:00.000Z"), events),
    );
    expect(
      model.queue.entries.map((entry) => [entry.item, entry.kind]),
    ).toEqual([
      ["a0000001:main", "review"],
      ["a0000002:main", "new"],
      ["p0000001:main", "new"],
    ]);
    expect(model.newByDomain).toEqual([
      { domain: "arch", count: 1 },
      { domain: "lang-pl", count: 1 },
    ]);
    expect(
      model.domains.map((domain) =>
        domain.topics.map((row) => [row.path, row.cards, row.due]),
      ),
    ).toEqual([[["arch/flow", 2, 2]], [["lang-pl/words", 1, 1]]]);
    expect(model.domains[0]?.topics[0]?.points[1]).toBeNull();
    expect(model.forecast).toHaveLength(7);
    expect(model.comeback).toBeDefined();
  });

  it("has no plan to come back before the first answer or right after one", async () => {
    expect(
      homeModel(await snapshotAt(new Date("2026-11-26T09:00:00.000Z"), []))
        .comeback,
    ).toBeUndefined();
    const recent = [
      review(
        "a0000001:main",
        "2026-11-25T09:00:00.000Z",
        "01KB0000000000000000000002",
      ),
    ];
    expect(
      homeModel(await snapshotAt(new Date("2026-11-26T09:00:00.000Z"), recent))
        .comeback,
    ).toBeUndefined();
  });
});

describe("archived topics on Home", () => {
  it("leave their domain group, which drops out when nothing is left, and wait apart", async () => {
    const snapshot = await snapshotAt(new Date("2026-11-26T09:00:00.000Z"), []);
    const model = homeModel({
      ...snapshot,
      bundle: {
        ...snapshot.bundle,
        topics: snapshot.bundle.topics.map((topic) =>
          topic.path === "lang-pl/words"
            ? { ...topic, status: "archived" }
            : topic,
        ),
      },
    });
    expect(model.domains.map((domain) => domain.id)).toEqual(["arch"]);
    expect(model.archived.map((row) => row.path)).toEqual(["lang-pl/words"]);
  });
});

describe("an archived topic's memory", () => {
  it("still shows what was learned, though its cards left the queue", async () => {
    const events = [
      review(
        "a0000001:main",
        "2026-11-20T09:00:00.000Z",
        "01KB0000000000000000000003",
      ),
    ];
    const snapshot = await snapshotAt(
      new Date("2026-11-26T09:00:00.000Z"),
      events,
    );
    const bundle = {
      ...snapshot.bundle,
      topics: snapshot.bundle.topics.map((topic) =>
        topic.path === "arch/flow" ? { ...topic, status: "archived" } : topic,
      ),
    };
    const model = homeModel({
      ...snapshot,
      bundle,
      deck: deckFromBundle(bundle),
    });
    const row = model.archived.find((topic) => topic.path === "arch/flow");
    expect(row?.points[0]).toEqual(expect.any(Number));
    expect(row?.due).toBe(0);
  });
});

describe("the goal in focus on Home", () => {
  it("is one line with the coverage and the main step, and is gone without a focus", async () => {
    const row = homeModel(await snapshot([PREP])).focusGoal;
    expect(row).toEqual({
      slug: "prep",
      title: "Prep",
      lang: "en",
      coverage: { captured: 2, total: 3 },
      step: { kind: "capture", topic: "Capacity" },
      line: "main",
    });
    expect(
      homeModel(await snapshot([{ ...PREP, focus: false }])).focusGoal,
    ).toBeUndefined();
    expect(homeModel(await snapshot([])).focusGoal).toBeUndefined();
  });

  it("names the parallel step when the main line is through, by its plain text", async () => {
    const done = goal({
      ...PREP,
      modules: PREP.modules.map((entry) => ({
        ...entry,
        topics: entry.topics.map((topic) => ({ ...topic, captured: true })),
        exercises:
          entry.id === "defense"
            ? [exercise("Mock **interview**", false, "Mock interview")]
            : entry.exercises.map((item) => ({ ...item, done: true })),
      })),
    });
    const base = await snapshot([done]);
    const bundle = {
      ...base.bundle,
      topics: [
        ...base.bundle.topics,
        { ...BUNDLE.topics[0], path: "arch/capacity", cards: [] },
      ] as ContentBundle["topics"],
    };
    expect(homeModel({ ...base, bundle }).focusGoal).toMatchObject({
      step: { kind: "exercise", text: "Mock interview" },
      line: "parallel",
    });
  });
});
