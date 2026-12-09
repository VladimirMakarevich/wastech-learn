import { describe, expect, it } from "vitest";
import { compileBundle, parseContent } from "../src/index.js";
import { topicFiles } from "./content-builders.js";

const BUILT_AT = new Date("2026-12-09T00:00:00.000Z");

const passport = (extra: readonly string[] = []): string =>
  [
    "---",
    "title: Interview prep",
    "lang: en",
    "status: active",
    ...extra,
    "created: 2026-12-01",
    "origin: claude-code",
    "phases:",
    "  - { id: start, title: Start }",
    "  - { id: core, title: Core }",
    "  - { id: weekly, title: Weekly, parallel: true }",
    "---",
    "",
    "# Interview prep",
    "",
    "## Why",
    "",
    "To pass the interview.",
    "",
    "## Ready when",
    "",
    "I can explain **backpressure**.",
    "",
    "## Rhythm",
    "",
    "Daily.",
    "",
    "## Modules",
    "",
    "- [Foundations](modules/01-foundations.md)",
    "",
  ].join("\n");

const moduleText = (
  phase: string,
  topics: readonly string[],
  exercises: readonly string[] = [],
  status = "active",
): string =>
  [
    "---",
    `phase: ${phase}`,
    `status: ${status}`,
    ...(topics.length === 0
      ? ["topics: []"]
      : ["topics:", ...topics.map((topic) => `  - ${topic}`)]),
    "---",
    "",
    "# Module",
    "",
    "## Outcome",
    "",
    "I can do it.",
    "",
    "## Exercises",
    "",
    ...exercises,
    "",
  ].join("\n");

const GOAL = "goals/prep";

const goalFiles = (): [string, string][] => [
  [`${GOAL}/index.md`, passport(["focus: true", "horizon: 2027-02-15"])],
  [
    `${GOAL}/modules/01-foundations.md`,
    moduleText(
      "start",
      [
        "arch/flow",
        "{ path: arch/capacity-estimation, title: Capacity estimation }",
      ],
      ["- [x] Draw the buffer (2026-12-03)"],
    ),
  ],
  [
    `${GOAL}/modules/02-runtime.md`,
    moduleText("core", ["arch/flow"], ["- [ ] Walk through a channel"]),
  ],
  [
    `${GOAL}/modules/03-defense.md`,
    moduleText("weekly", [], ["- [ ] Mock interview"]),
  ],
  [
    `${GOAL}/modules/04-ai-systems.md`,
    moduleText("core", ["arch/evals"], [], "draft"),
  ],
];

const parse = (entries: readonly [string, string][]) =>
  parseContent(new Map(entries));

describe("parsing goals", () => {
  it("reads the passport with every field and its sections; horizon and focus may be absent", async () => {
    const { model, findings } = await parse([
      ...goalFiles(),
      ["goals/plain/index.md", passport()],
    ]);
    expect(findings).toEqual([]);
    expect(model.goals.map((goal) => goal.slug)).toEqual(["plain", "prep"]);
    const [plain, prep] = model.goals;
    expect(prep?.dir).toBe(GOAL);
    expect(prep?.index.frontMatter).toEqual({
      title: "Interview prep",
      lang: "en",
      status: "active",
      focus: true,
      created: "2026-12-01",
      horizon: "2027-02-15",
      origin: "claude-code",
      phases: [
        { id: "start", title: "Start" },
        { id: "core", title: "Core" },
        { id: "weekly", title: "Weekly", parallel: true },
      ],
    });
    expect(prep?.index.sections.map((section) => section.name)).toEqual([
      "Why",
      "Ready when",
      "Rhythm",
      "Modules",
    ]);
    expect(plain?.index.frontMatter.focus).toBeUndefined();
    expect(plain?.index.frontMatter.horizon).toBeUndefined();
    expect(plain?.modules).toEqual([]);
  });

  it("orders modules by the passport's phases, then NN, and takes the id from the file name", async () => {
    const { model } = await parse(goalFiles());
    const modules = model.goals[0]?.modules ?? [];
    expect(modules.map((module) => [module.id, module.order])).toEqual([
      ["foundations", 1],
      ["runtime", 2],
      ["ai-systems", 4],
      ["defense", 3],
    ]);
    expect(modules[0]?.topics).toEqual([
      { path: "arch/flow", title: undefined },
      { path: "arch/capacity-estimation", title: "Capacity estimation" },
    ]);
    expect(modules.find((module) => module.id === "defense")?.topics).toEqual(
      [],
    );
  });

  it("puts a module of an unknown phase last", async () => {
    const { model, findings } = await parse([
      ...goalFiles(),
      [`${GOAL}/modules/00-intro.md`, moduleText("later", [])],
    ]);
    expect(findings).toEqual([]);
    expect(model.goals[0]?.modules.at(-1)?.id).toBe("intro");
  });

  it("reads done exercises with and without a date, and only task items", async () => {
    const { model } = await parse([
      [`${GOAL}/index.md`, passport()],
      [
        `${GOAL}/modules/01-foundations.md`,
        moduleText(
          "start",
          [],
          [
            "- [x] Draw the `buffer` (2026-12-01)",
            "- [ ] Explain it (2026-12-02)",
            "- [x] Ticked by hand",
            "- A note, not an exercise",
            "  - [ ] nested, not an exercise",
          ],
        ),
      ],
    ]);
    expect(model.goals[0]?.modules[0]?.exercises).toEqual([
      {
        text: "Draw the `buffer`",
        plain: "Draw the buffer",
        done: true,
        doneOn: "2026-12-01",
        line: 15,
      },
      {
        text: "Explain it (2026-12-02)",
        plain: "Explain it (2026-12-02)",
        done: false,
        doneOn: undefined,
        line: 16,
      },
      {
        text: "Ticked by hand",
        plain: "Ticked by hand",
        done: true,
        doneOn: undefined,
        line: 17,
      },
    ]);
  });

  it("reports a schema error with the file, the field and its line, and keeps the file out", async () => {
    const broken = moduleText("start", ["not a path"]);
    const { model, findings } = await parse([
      ...goalFiles(),
      [`${GOAL}/modules/05-broken.md`, broken],
      ["goals/dup/index.md", passport().replace("{ id: core,", "{ id: start,")],
    ]);
    expect(findings).toEqual([
      {
        ruleId: "front-matter-schema",
        severity: "error",
        file: "goals/dup/index.md",
        line: 7,
        params: { field: "phases[1].id" },
      },
      {
        ruleId: "front-matter-schema",
        severity: "error",
        file: `${GOAL}/modules/05-broken.md`,
        line: 4,
        params: { field: "topics[0]" },
      },
    ]);
    expect(model.goals.map((goal) => goal.slug)).toEqual(["prep"]);
    expect(model.goals[0]?.modules).toHaveLength(4);
  });

  it("reports modules whose passport is missing and ignores files not named NN-<id>.md", async () => {
    const { model, findings } = await parse([
      ["goals/lost/modules/01-a.md", moduleText("start", [])],
      ...goalFiles(),
      [`${GOAL}/modules/notes.md`, "free text"],
      [`${GOAL}/notes.md`, "free text"],
    ]);
    expect(findings).toEqual([
      {
        ruleId: "goal-missing",
        severity: "error",
        file: "goals/lost/modules/01-a.md",
        params: { goal: "lost" },
      },
    ]);
    expect(model.goals[0]?.modules).toHaveLength(4);
  });
});

describe("compiling goals into the bundle", () => {
  it("carries the passport, the phases, the modules with captured topics and exercises", async () => {
    const files = new Map([...topicFiles("arch", "flow"), ...goalFiles()]);
    const { model, findings } = await parseContent(files);
    expect(findings).toEqual([]);
    const bundle = await compileBundle(model, files, { builtAt: BUILT_AT });
    expect(bundle.version).toBe(1);
    const [goal] = bundle.goals ?? [];
    expect(goal).toMatchObject({
      slug: "prep",
      title: "Interview prep",
      lang: "en",
      status: "active",
      focus: true,
      created: "2026-12-01",
      horizon: "2027-02-15",
      origin: "claude-code",
      phases: [
        { id: "start", title: "Start", parallel: false },
        { id: "core", title: "Core", parallel: false },
        { id: "weekly", title: "Weekly", parallel: true },
      ],
      whyHtml: "<p>To pass the interview.</p>",
      readyWhenHtml: "<p>I can explain <strong>backpressure</strong>.</p>",
      rhythmHtml: "<p>Daily.</p>",
      file: `${GOAL}/index.md`,
    });
    expect(goal?.modules.map((module) => module.id)).toEqual([
      "foundations",
      "runtime",
      "ai-systems",
      "defense",
    ]);
    expect(goal?.modules[0]).toEqual({
      id: "foundations",
      order: 1,
      phase: "start",
      status: "active",
      title: "Module",
      outcomeHtml: "<p>I can do it.</p>",
      topics: [
        { path: "arch/flow", captured: true, title: "Flow" },
        {
          path: "arch/capacity-estimation",
          captured: false,
          title: "Capacity estimation",
        },
      ],
      exercises: [
        {
          text: "Draw the buffer",
          plain: "Draw the buffer",
          html: "<p>Draw the buffer</p>",
          done: true,
          doneOn: "2026-12-03",
        },
      ],
      file: `${GOAL}/modules/01-foundations.md`,
    });
    expect(goal?.modules[2]?.topics).toEqual([
      { path: "arch/evals", captured: false, title: null },
    ]);
  });

  it("orders goals by code unit in the model and the bundle alike", async () => {
    const files = new Map([
      ["goals/alpha/index.md", passport()],
      ["goals/Zeta/index.md", passport()],
    ]);
    const { model } = await parseContent(files);
    const bundle = await compileBundle(model, files, { builtAt: BUILT_AT });
    expect(model.goals.map((goal) => goal.slug)).toEqual(["Zeta", "alpha"]);
    expect(bundle.goals?.map((goal) => goal.slug)).toEqual(["Zeta", "alpha"]);
  });

  it("leaves the goals field out of a bundle without goals", async () => {
    const files = new Map(topicFiles("arch", "flow"));
    const { model } = await parseContent(files);
    const bundle = await compileBundle(model, files, { builtAt: BUILT_AT });
    expect("goals" in bundle).toBe(false);
  });
});
