import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  bundleGoalContent,
  bundleGoalSource,
  goalProgress,
  toGoalContent,
  toGoalSource,
} from "@wastech-learn/session";
import {
  createScheduler,
  replay,
  seededRng,
  type ReplayEvent,
} from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import {
  buildBundle,
  checkRepository,
  loadConfig,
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

  it("give the same progress from the model and from the bundle", async () => {
    const root = await goalsCopy();
    const [{ model }, built, config] = await Promise.all([
      checkRepository(root),
      buildBundle(root, BUILT_AT),
      loadConfig(root),
    ]);
    if (!built.ok) throw new Error("unexpected findings");
    const scheduler = await createScheduler(config);
    const events: ReplayEvent[] = model.cards
      .filter((card) => card.topic === "architecture/backpressure")
      .slice(0, 3)
      .map((card, index) => ({
        id: `01K${String(index).padStart(23, "0")}`,
        ts: `2026-11-0${String(index + 1)}T10:00:00.000Z`,
        kind: "review",
        item: card.items[0] ?? "",
        rating: 3,
      }));
    const state = replay(events, scheduler, config, BUILT_AT);
    for (const goal of model.goals) {
      const meta = built.bundle.goals?.find(
        (entry) => entry.slug === goal.slug,
      );
      if (meta === undefined) throw new Error(`no ${goal.slug} in the bundle`);
      const fromModel = goalProgress(
        toGoalSource(goal),
        toGoalContent(model),
        state,
        scheduler,
        config,
        BUILT_AT,
      );
      const fromBundle = goalProgress(
        bundleGoalSource(meta),
        bundleGoalContent(built.bundle),
        state,
        scheduler,
        config,
        BUILT_AT,
      );
      expect(fromBundle).toEqual(fromModel);
    }
    const prep = model.goals.find((goal) => goal.slug === "interview-prep");
    if (prep === undefined) throw new Error("no interview-prep");
    const progress = goalProgress(
      toGoalSource(prep),
      toGoalContent(model),
      state,
      scheduler,
      config,
      BUILT_AT,
    );
    expect(progress.coverage).toEqual({ captured: 2, total: 3 });
    expect(progress.reviewedItems).toBe(3);
    expect(progress.steps.main).toEqual({
      kind: "capture",
      module: "foundations",
      topic: "architecture/capacity-estimation",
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

const edit = async (
  root: string,
  file: string,
  change: (text: string) => string,
): Promise<void> => {
  const path = join(root, file);
  await writeFile(path, change(await readFile(path, "utf8")));
};

describe("errors between the files of a goal", () => {
  it("are check findings with file and line, and the bundle still builds by the fallback rules", async () => {
    const root = await goalsCopy();
    const prep = "goals/interview-prep";
    await edit(root, RUNTIME, (text) =>
      text.replace("phase: core", "phase: later"),
    );
    await copyFile(
      join(root, `${prep}/modules/03-defense.md`),
      join(root, `${prep}/modules/03-mocks.md`),
    );
    await edit(root, `${prep}/index.md`, (text) =>
      text.replace(
        "- [AI systems](modules/04-ai-systems.md)",
        "- [AI systems](modules/04-ai-systems.md)\n- [Gone](modules/09-gone.md)",
      ),
    );
    await edit(root, "goals/polish-b1/index.md", (text) =>
      text.replace("status: active", "status: active\nfocus: true"),
    );
    await edit(root, "goals/old-exam/index.md", (text) =>
      text.replace("status: done", "status: done\nfocus: true"),
    );

    const result = await checkRepository(root);
    expect(result.findings).toEqual([
      {
        ruleId: "goal-module-link-missing",
        severity: "error",
        file: `${prep}/index.md`,
        line: 36,
        params: { link: "modules/09-gone.md" },
      },
      {
        ruleId: "goal-phase-unknown",
        severity: "error",
        file: RUNTIME,
        line: 2,
        params: { phase: "later" },
      },
      {
        ruleId: "goal-module-duplicate",
        severity: "error",
        file: `${prep}/modules/03-mocks.md`,
        line: 1,
        params: { other: "03-defense.md" },
      },
      {
        ruleId: "goal-module-unlisted",
        severity: "error",
        file: `${prep}/modules/03-mocks.md`,
        line: 1,
        params: { index: `${prep}/index.md` },
      },
      {
        ruleId: "goal-focus-inactive",
        severity: "warning",
        file: "goals/old-exam/index.md",
        line: 5,
        params: { status: "done" },
      },
      {
        ruleId: "goal-focus-multiple",
        severity: "error",
        file: "goals/polish-b1/index.md",
        line: 5,
        params: { goal: "interview-prep" },
      },
    ]);

    const build = await buildBundle(root, BUILT_AT);
    if (!build.ok) throw new Error("the bundle did not build");
    const goals = build.bundle.goals ?? [];
    expect(goals.filter((goal) => goal.focus).map((goal) => goal.slug)).toEqual(
      ["interview-prep"],
    );
    expect(
      goals
        .find((goal) => goal.slug === "interview-prep")
        ?.modules.map((module) => module.id),
    ).toEqual(["foundations", "ai-systems", "defense", "mocks", "runtime"]);
  }, 30_000);

  it("report two modules with one id under different numbers", async () => {
    const root = await goalsCopy();
    const modules = "goals/interview-prep/modules";
    await copyFile(join(root, RUNTIME), join(root, `${modules}/05-runtime.md`));
    const result = await checkRepository(root);
    expect(
      result.findings.filter(
        (finding) => finding.ruleId === "goal-module-duplicate",
      ),
    ).toEqual([
      {
        ruleId: "goal-module-duplicate",
        severity: "error",
        file: `${modules}/05-runtime.md`,
        line: 1,
        params: { other: "02-runtime.md" },
      },
    ]);
  }, 30_000);

  it("report a link with a bare % as leading to no file instead of stopping check", async () => {
    const root = await goalsCopy();
    await edit(root, "goals/interview-prep/index.md", (text) =>
      text.replace(
        "- [AI systems](modules/04-ai-systems.md)",
        "- [AI systems](modules/04-ai-systems.md)\n- [Notes](100%.md)",
      ),
    );
    const result = await checkRepository(root);
    expect(
      result.findings.filter(
        (finding) => finding.ruleId === "goal-module-link-missing",
      ),
    ).toEqual([
      {
        ruleId: "goal-module-link-missing",
        severity: "error",
        file: "goals/interview-prep/index.md",
        line: 36,
        params: { link: "100%.md" },
      },
    ]);
  }, 30_000);

  it("leave planned topics out of the findings and list them per followed goal", async () => {
    const result = await checkRepository(await goalsCopy());
    expect(result.findings).toEqual([]);
    expect(result.plannedTopics).toEqual([
      {
        goal: "interview-prep",
        topics: ["architecture/capacity-estimation", "architecture/evals"],
      },
    ]);
  }, 30_000);
});

describe("the golden sample without goals", () => {
  it("builds a bundle without a goals field", async () => {
    const result = await buildBundle(GOLDEN, BUILT_AT);
    if (!result.ok) throw new Error("golden has findings");
    expect("goals" in result.bundle).toBe(false);
  }, 30_000);
});
