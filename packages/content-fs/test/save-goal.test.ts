import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TOOL_INPUT_SCHEMAS, type SaveGoalInput } from "@wastech-learn/core";
import { seededRng } from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import {
  openWorkspace,
  runIdempotent,
  saveGoal,
  type Workspace,
} from "../src/index.js";
import { goalsCopy } from "./helpers.js";

const PREP = "goals/interview-prep/index.md";
const POLISH = "goals/polish-b1/index.md";
const MODULES = "goals/interview-prep/modules";
const FOUNDATIONS = `${MODULES}/01-foundations.md`;
const RUNTIME = `${MODULES}/02-runtime.md`;
const DEFENSE = `${MODULES}/03-defense.md`;
const AI = `${MODULES}/04-ai-systems.md`;
const NOW = new Date("2026-12-09T10:00:00.000Z");

const workspaceOn = (root: string): Workspace =>
  openWorkspace({ root, now: () => NOW, random: seededRng(3) });

const read = (root: string, path: string): Promise<string> =>
  readFile(join(root, path), "utf8");

const readAll = async (
  root: string,
  paths: readonly string[],
): Promise<string[]> => Promise.all(paths.map((path) => read(root, path)));

const parse = (raw: unknown): SaveGoalInput =>
  TOOL_INPUT_SCHEMAS.save_goal.parse(raw);

const NEW_GOAL = {
  goal: "system-design",
  title: "System design",
  lang: "en",
  phases: [
    { id: "start", title: "Start" },
    { id: "weekly", title: "Every week", parallel: true },
  ],
  why: "Design a service end to end in an interview.",
  readyWhen: "- I can draw a design in thirty minutes.",
  rhythm: "Fifteen minutes a day.",
  modules: [
    {
      id: "basics",
      order: 1,
      title: "Basics",
      phase: "start",
      outcome: "I can name the parts of a service.",
      addTopics: [
        "architecture/backpressure",
        { path: "architecture/caching", title: "Caching" },
      ],
      addExercises: ["Draw a URL shortener"],
    },
    {
      id: "mocks",
      title: "Mocks",
      phase: "weekly",
      addExercises: ["Mock interview on a chat service"],
    },
  ],
};

describe("creating a goal", () => {
  it("writes the passport, the modules and their links in one write", async () => {
    const root = await goalsCopy();
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({ ...NEW_GOAL, requestId: "r-1" }),
    );
    expect(outcome.status).toBe("written");
    expect(outcome.report.errorCount).toBe(0);
    expect(outcome.result).toEqual({
      goal: "system-design",
      created: true,
      paths: [
        "goals/system-design/index.md",
        "goals/system-design/modules/01-basics.md",
        "goals/system-design/modules/02-mocks.md",
      ],
    });
    expect(await read(root, "goals/system-design/index.md")).toBe(
      [
        "---",
        "title: System design",
        "lang: en",
        "status: active",
        "created: 2026-12-09",
        "origin: claude-code",
        "phases:",
        "  - { id: start, title: Start }",
        "  - { id: weekly, title: Every week, parallel: true }",
        "---",
        "",
        "# System design",
        "",
        "## Why",
        "",
        "Design a service end to end in an interview.",
        "",
        "## Ready when",
        "",
        "- I can draw a design in thirty minutes.",
        "",
        "## Rhythm",
        "",
        "Fifteen minutes a day.",
        "",
        "## Modules",
        "",
        "- [Basics](modules/01-basics.md)",
        "- [Mocks](modules/02-mocks.md)",
        "",
      ].join("\n"),
    );
    expect(await read(root, "goals/system-design/modules/01-basics.md")).toBe(
      [
        "---",
        "phase: start",
        "status: active",
        "topics:",
        "  - architecture/backpressure",
        "  - { path: architecture/caching, title: Caching }",
        "---",
        "",
        "# Basics",
        "",
        "## Outcome",
        "",
        "I can name the parts of a service.",
        "",
        "## Exercises",
        "",
        "- [ ] Draw a URL shortener",
        "",
      ].join("\n"),
    );
    const { model } = (await workspaceOn(root).snapshot()).parsed;
    const goal = model.goals.find((each) => each.slug === "system-design");
    expect(goal?.modules.map((module) => module.id)).toEqual([
      "basics",
      "mocks",
    ]);
  }, 30_000);

  it("writes nothing on a dry run and answers with the plan and the findings", async () => {
    const root = await goalsCopy();
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({ ...NEW_GOAL, dryRun: true }),
    );
    expect(outcome.status).toBe("dry-run");
    expect(outcome.result.paths).toHaveLength(3);
    expect(outcome.report.errorCount).toBe(0);
    expect(await readdir(join(root, "goals"))).not.toContain("system-design");
  }, 30_000);

  it("blocks a new goal without a required field and names it", async () => {
    const root = await goalsCopy();
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({ ...NEW_GOAL, lang: undefined, requestId: "r-1" }),
    );
    expect(outcome.status).toBe("blocked");
    expect(outcome.report.findings).toContainEqual(
      expect.objectContaining({
        ruleId: "front-matter-schema",
        file: "goals/system-design/index.md",
        params: { field: "lang" },
      }),
    );
    expect(await readdir(join(root, "goals"))).not.toContain("system-design");
  }, 30_000);

  it("answers a repeated requestId with the first result and writes nothing more", async () => {
    const root = await goalsCopy();
    const input = parse({
      goal: "interview-prep",
      modules: [{ id: "runtime", addExercises: ["Explain a deadlock"] }],
      requestId: "r-7",
    });
    let writes = 0;
    const call = {
      tool: "save_goal",
      requestId: "r-7",
      input,
      now: NOW,
      lifetimeMs: 60_000,
    };
    const write = async () => {
      writes++;
      const outcome = await saveGoal(workspaceOn(root), input);
      return { result: outcome.result, written: outcome.status === "written" };
    };
    const first = await runIdempotent(root, call, write);
    const after = await read(root, RUNTIME);
    expect(await runIdempotent(root, call, write)).toEqual(first);
    expect(writes).toBe(1);
    expect(await read(root, RUNTIME)).toBe(after);
  }, 30_000);
});

describe("adding to a goal", () => {
  it("changes only what the input names: marks and other modules stay byte for byte", async () => {
    const root = await goalsCopy();
    const untouched = [FOUNDATIONS, DEFENSE, AI, POLISH];
    const before = await readAll(root, untouched);
    const runtime = await read(root, RUNTIME);
    const prep = await read(root, PREP);
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({
        goal: "interview-prep",
        modules: [
          {
            id: "runtime",
            title: "Runtime and channels",
            addTopics: [{ path: "dotnet/channels", title: "Channels" }],
            removeTopics: ["architecture/backpressure"],
            addExercises: ["Explain a deadlock"],
          },
          {
            id: "evals",
            title: "Evals",
            phase: "core",
            status: "draft",
            outcome: "I can design an eval set.",
          },
        ],
        requestId: "r-2",
      }),
    );
    expect(outcome.status).toBe("written");
    expect(outcome.result.paths).toEqual([
      PREP,
      RUNTIME,
      `${MODULES}/05-evals.md`,
    ]);
    expect(await readAll(root, untouched)).toEqual(before);
    expect(await read(root, RUNTIME)).toBe(
      runtime
        .replace(
          "  - architecture/backpressure\n",
          "  - { path: dotnet/channels, title: Channels }\n",
        )
        .replace("# Runtime\n", "# Runtime and channels\n")
        .replace("console app\n", "console app\n- [ ] Explain a deadlock\n"),
    );
    expect(await read(root, PREP)).toBe(
      prep
        .replace(
          "[Runtime](modules/02-runtime.md)",
          "[Runtime and channels](modules/02-runtime.md)",
        )
        .replace(
          "(modules/04-ai-systems.md)\n",
          "(modules/04-ai-systems.md)\n- [Evals](modules/05-evals.md)\n",
        ),
    );
  }, 30_000);

  it("replaces the passport fields given and keeps the rest", async () => {
    const root = await goalsCopy();
    const prep = await read(root, PREP);
    await saveGoal(
      workspaceOn(root),
      parse({
        goal: "interview-prep",
        title: "Backend interview",
        horizon: null,
        rhythm: "Thirty minutes a day.",
        phases: [
          { id: "start", title: "Start" },
          { id: "core", title: "Core" },
          { id: "weekly", title: "Weekly", parallel: true },
        ],
        requestId: "r-3",
      }),
    );
    expect(await read(root, PREP)).toBe(
      prep
        .replace("title: Interview prep", "title: Backend interview")
        .replace("# Interview prep", "# Backend interview")
        .replace("horizon: 2027-02-15\n", "")
        .replace("From the first week", "Weekly")
        .replace(
          "Twenty minutes of review every day, one exercise a week.",
          "Thirty minutes a day.",
        ),
    );
  }, 30_000);

  it("changes nothing when everything given is already there", async () => {
    const root = await goalsCopy();
    const runtime = await read(root, RUNTIME);
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({
        goal: "interview-prep",
        modules: [
          {
            id: "runtime",
            addTopics: ["dotnet/async-await"],
            addExercises: [
              "Walk through a bounded channel in a small console app",
            ],
          },
        ],
        requestId: "r-4",
      }),
    );
    expect(outcome.result.paths).toEqual([]);
    expect(await read(root, RUNTIME)).toBe(runtime);
  }, 30_000);

  it("numbers a new module without order after the orders the same call gives", async () => {
    const root = await goalsCopy();
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({
        goal: "interview-prep",
        modules: [
          { id: "evals", title: "Evals", phase: "core" },
          { id: "mocks", title: "Mocks", phase: "weekly", order: 5 },
        ],
        requestId: "r-12",
      }),
    );
    expect(outcome.status).toBe("written");
    expect(await readdir(join(root, MODULES))).toEqual(
      expect.arrayContaining(["05-mocks.md", "06-evals.md"]),
    );
  }, 30_000);

  it("leaves a passport laid out by hand out of a write that changes only a module", async () => {
    const root = await goalsCopy();
    const spaced = (await read(root, PREP)).replace(
      "## Rhythm\n\n",
      "## Rhythm\n\n\n",
    );
    await writeFile(join(root, PREP), spaced);
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({
        goal: "interview-prep",
        modules: [{ id: "runtime", addExercises: ["Explain a deadlock"] }],
        requestId: "r-13",
      }),
    );
    expect(outcome.result.paths).toEqual([RUNTIME]);
    expect(await read(root, PREP)).toBe(spaced);
  }, 30_000);

  it("blocks a module whose phase is not in the goal and writes nothing", async () => {
    const root = await goalsCopy();
    const prep = await read(root, PREP);
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({
        goal: "interview-prep",
        modules: [{ id: "extra", title: "Extra", phase: "later" }],
        requestId: "r-5",
      }),
    );
    expect(outcome.status).toBe("blocked");
    expect(outcome.report.errorCount).toBeGreaterThan(0);
    expect(await read(root, PREP)).toBe(prep);
    expect(await readdir(join(root, MODULES))).not.toContain("05-extra.md");
  }, 30_000);
});

describe("focus through save_goal", () => {
  it("moves the focus: both passports in one write", async () => {
    const root = await goalsCopy();
    const prep = await read(root, PREP);
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({ goal: "polish-b1", focus: true, requestId: "r-6" }),
    );
    expect(outcome.result.paths).toEqual([POLISH, PREP]);
    expect(await read(root, POLISH)).toMatch(/^focus: true$/m);
    expect(await read(root, PREP)).toBe(prep.replace("focus: true\n", ""));
  }, 30_000);

  it("takes the focus off a goal whose status leaves active in the same write", async () => {
    const root = await goalsCopy();
    const prep = await read(root, PREP);
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({ goal: "interview-prep", status: "done", requestId: "r-10" }),
    );
    expect(outcome.status).toBe("written");
    expect(await read(root, PREP)).toBe(
      prep.replace("status: active\nfocus: true\n", "status: done\n"),
    );
  }, 30_000);

  it("leaves no goal in focus when the goal holding it gives it up while another passport asks too", async () => {
    const root = await goalsCopy();
    const polish = await read(root, POLISH);
    await writeFile(
      join(root, POLISH),
      polish.replace("status: active\n", "status: active\nfocus: true\n"),
    );
    const outcome = await saveGoal(
      workspaceOn(root),
      parse({ goal: "interview-prep", focus: false, requestId: "r-14" }),
    );
    expect(outcome.result.paths).toEqual([PREP, POLISH]);
    expect(await read(root, PREP)).not.toMatch(/^focus:/m);
    expect(await read(root, POLISH)).toBe(polish);
  }, 30_000);

  it("refuses focus on a goal that is not active", async () => {
    const root = await goalsCopy();
    await expect(
      saveGoal(
        workspaceOn(root),
        parse({ goal: "archived-plan", focus: true, requestId: "r-8" }),
      ),
    ).rejects.toMatchObject({ code: "goal-inactive" });
  }, 30_000);
});

describe("save_goal input", () => {
  it("rejects a schema error before anything is read", () => {
    const schema = TOOL_INPUT_SCHEMAS.save_goal;
    expect(schema.safeParse({ goal: "Bad Slug", dryRun: true }).success).toBe(
      false,
    );
    const both = schema.safeParse({
      goal: "interview-prep",
      modules: [
        {
          id: "runtime",
          addTopics: ["dotnet/async-await"],
          removeTopics: ["dotnet/async-await"],
        },
      ],
      dryRun: true,
    });
    expect(both.error?.issues[0]?.path).toEqual(["modules", 0, "addTopics", 0]);
    expect(
      schema.safeParse({
        goal: "g",
        modules: [{ id: "m", addExercises: ["[x] done already"] }],
        dryRun: true,
      }).success,
    ).toBe(false);
    expect(schema.safeParse({ goal: "g" }).error?.issues[0]?.path).toEqual([
      "requestId",
    ]);
  });
});

describe("goals outside the repository", () => {
  it("refuses to write through a goals folder linked outside", async () => {
    const root = await goalsCopy();
    const outside = await mkdtemp(join(tmpdir(), "outside-goals-"));
    await rm(join(root, "goals"), { recursive: true });
    await symlink(outside, join(root, "goals"));
    await expect(
      saveGoal(workspaceOn(root), parse({ ...NEW_GOAL, requestId: "r-9" })),
    ).rejects.toMatchObject({ code: "path-outside-content" });
    expect(await readdir(outside)).toEqual([]);
  }, 30_000);
});
