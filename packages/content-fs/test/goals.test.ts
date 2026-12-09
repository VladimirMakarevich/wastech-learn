import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { seededRng } from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import {
  buildBundle,
  checkRepository,
  loadRepository,
  openWorkspace,
  serializeBundle,
} from "../src/index.js";
import { GOLDEN, goalsCopy } from "./helpers.js";

const BUILT_AT = new Date("2026-12-09T00:00:00.000Z");
const RUNTIME = "goals/interview-prep/modules/02-runtime.md";

const topicFilesOf = async (root: string): Promise<string[]> => {
  const { files } = await loadRepository(root, { hostname: () => "test" });
  return [...files]
    .filter(([path]) => path.startsWith("content/architecture/backpressure/"))
    .map(([path, text]) => `${path}\n${text}`);
};

describe("goals in a golden copy", () => {
  it("enter the model next to the topics, sorted by slug", async () => {
    const root = await goalsCopy();
    const result = await checkRepository(root);
    expect(result.findings).toEqual([]);
    expect(result.model.topics).toHaveLength(3);
    expect(result.model.cards).toHaveLength(30);
    expect(result.model.goals.map((goal) => goal.slug)).toEqual([
      "archived-plan",
      "interview-prep",
      "old-exam",
      "polish-b1",
    ]);
  }, 30_000);

  it("let one topic serve two modules without touching the topic's files", async () => {
    const root = await goalsCopy();
    const before = await topicFilesOf(root);
    const { model } = await checkRepository(root);
    const prep = model.goals.find((goal) => goal.slug === "interview-prep");
    const using = prep?.modules
      .filter((module) =>
        module.topics.some(
          (topic) => topic.path === "architecture/backpressure",
        ),
      )
      .map((module) => module.id);
    expect(using).toEqual(["foundations", "runtime"]);
    expect(await topicFilesOf(root)).toEqual(before);
    expect(await topicFilesOf(GOLDEN)).toEqual(before);
  }, 30_000);

  it("compile into the bundle with captured and planned topics, the rest of the bundle unchanged", async () => {
    const root = await goalsCopy();
    const [withGoals, plain] = await Promise.all([
      buildBundle(root, BUILT_AT),
      buildBundle(GOLDEN, BUILT_AT),
    ]);
    if (!withGoals.ok || !plain.ok) throw new Error("unexpected findings");
    const { goals, ...rest } = withGoals.bundle;
    expect(serializeBundle(rest)).toBe(serializeBundle(plain.bundle));
    expect(goals?.map((goal) => goal.slug)).toEqual([
      "archived-plan",
      "interview-prep",
      "old-exam",
      "polish-b1",
    ]);
    const prep = goals?.find((goal) => goal.slug === "interview-prep");
    expect(prep).toMatchObject({
      title: "Interview prep",
      status: "active",
      focus: true,
      horizon: "2027-02-15",
      file: "goals/interview-prep/index.md",
    });
    expect(prep?.whyHtml).toContain("backend interview");
    const foundations = prep?.modules[0];
    expect(foundations?.topics).toEqual([
      {
        path: "architecture/backpressure",
        captured: true,
        title: "Backpressure",
      },
      {
        path: "architecture/capacity-estimation",
        captured: false,
        title: "Capacity estimation",
      },
    ]);
    expect(foundations?.exercises).toMatchObject([
      { done: true, doneOn: "2026-12-03" },
    ]);
  }, 30_000);

  it("stop the bundle on a schema error in a module, naming the file and the field", async () => {
    const root = await goalsCopy();
    const text = await readFile(join(root, RUNTIME), "utf8");
    await writeFile(
      join(root, RUNTIME),
      text.replace("status: active", "status: finished"),
    );
    const result = await buildBundle(root, BUILT_AT);
    expect(result).toEqual({
      ok: false,
      findings: [
        {
          ruleId: "front-matter-schema",
          severity: "error",
          file: RUNTIME,
          line: 3,
          params: { field: "status" },
        },
      ],
    });
  }, 30_000);

  it("are read again by a workspace once a goal file changes", async () => {
    const root = await goalsCopy();
    const workspace = openWorkspace({
      root,
      now: () => BUILT_AT,
      random: seededRng(1),
    });
    const first = await workspace.snapshot();
    const text = await readFile(join(root, RUNTIME), "utf8");
    await writeFile(join(root, RUNTIME), text.replace("# Runtime", "# Async"));
    const second = await workspace.snapshot();
    expect(second.stamp).not.toBe(first.stamp);
    const titles = second.parsed.model.goals
      .find((goal) => goal.slug === "interview-prep")
      ?.modules.map((module) => module.title);
    expect(titles).toContain("Async");
  }, 30_000);
});

describe("the golden sample without goals", () => {
  it("builds a bundle without a goals field", async () => {
    const result = await buildBundle(GOLDEN, BUILT_AT);
    if (!result.ok) throw new Error("golden has findings");
    expect("goals" in result.bundle).toBe(false);
  }, 30_000);
});
