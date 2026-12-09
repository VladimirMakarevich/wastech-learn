import { describe, expect, it } from "vitest";
import { goalFallbacks, type GoalFallbackInput } from "../src/index.js";

const goal = (
  slug: string,
  extra: Partial<GoalFallbackInput> = {},
): GoalFallbackInput => ({
  slug,
  status: "active",
  focus: false,
  phases: [{ id: "start" }, { id: "core" }],
  modules: [],
  ...extra,
});

describe("goal fallback rules", () => {
  it("leave the focus with the first active goal by slug, whatever order the goals come in", () => {
    const goals = [
      goal("polish-b1", { focus: true }),
      goal("interview-prep", { focus: true }),
      goal("algebra", { focus: true }),
    ];
    expect(goalFallbacks(goals).focus).toBe("algebra");
    expect(goalFallbacks(goals.slice(0, 2)).focus).toBe("interview-prep");
    expect(goalFallbacks([...goals].reverse().slice(1)).focus).toBe(
      "interview-prep",
    );
  });

  it("ignore a focus on a goal that is not active", () => {
    expect(
      goalFallbacks([
        goal("archived-plan", { status: "archived", focus: true }),
        goal("draft-plan", { status: "draft", focus: true }),
        goal("old-exam", { status: "done", focus: true }),
      ]).focus,
    ).toBeUndefined();
    expect(
      goalFallbacks([
        goal("old-exam", { status: "done", focus: true }),
        goal("polish-b1", { focus: true }),
      ]).focus,
    ).toBe("polish-b1");
  });

  it("name the modules whose phase the passport does not list", () => {
    const result = goalFallbacks([
      goal("interview-prep", {
        modules: [
          { id: "foundations", phase: "start" },
          { id: "runtime", phase: "later" },
        ],
      }),
      goal("polish-b1", { modules: [{ id: "restaurant", phase: "core" }] }),
    ]);
    expect(result.unphased).toEqual(
      new Map([["interview-prep", new Set(["runtime"])]]),
    );
  });
});
