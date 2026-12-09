import { cp, readFile, rename, rm, symlink } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  REQUESTS,
  connect,
  goalsCopy,
  snapshotTree,
  tempDir,
  withoutRequests,
} from "./helpers.js";

const MODULES = "goals/interview-prep/modules";
const FOUNDATIONS = `${MODULES}/01-foundations.md`;
const RUNTIME = `${MODULES}/02-runtime.md`;
const RUNTIME_EXERCISE =
  "Walk through a bounded channel in a small console app";

const read = (root: string, path: string): Promise<string> =>
  readFile(join(root, path), "utf8");

const topicInput = (topic: string, extra: Record<string, unknown> = {}) => ({
  domain: "architecture",
  topic,
  title: "Load shedding",
  lang: "en",
  familiarity: "familiar",
  keyIdea:
    "A service under too much load drops some requests on purpose, so the rest still get an answer.",
  ...extra,
});

describe("create_topic into a goal module", () => {
  it("writes the topic and appends its path to the module in one write", async () => {
    const root = await goalsCopy();
    const session = await connect(root);
    const result = await session.call(
      "create_topic",
      topicInput("load-shedding", {
        goal: "interview-prep",
        module: "runtime",
        requestId: "c-1",
      }),
    );
    expect(result.body).toMatchObject({
      status: "written",
      topic: "architecture/load-shedding",
      errors: 0,
      paths: [
        "content/architecture/load-shedding/index.md",
        "content/architecture/load-shedding/summary.md",
        "content/architecture/load-shedding/materials.md",
        RUNTIME,
      ],
    });
    expect(await read(root, RUNTIME)).toContain(
      "topics:\n  - dotnet/async-await\n  - architecture/backpressure\n  - architecture/load-shedding\n",
    );
    const status = await session.call("goal_status", {
      goal: "interview-prep",
    });
    const goals = status.body.goals as {
      modules: { id: string; topics: { path: string; captured: boolean }[] }[];
    }[];
    expect(
      goals[0]?.modules.find((module) => module.id === "runtime")?.topics,
    ).toContainEqual(
      expect.objectContaining({
        path: "architecture/load-shedding",
        captured: true,
      }),
    );
  });

  it("captures into a draft module too", async () => {
    const root = await goalsCopy();
    const session = await connect(root);
    const result = await session.call(
      "create_topic",
      topicInput("load-shedding", {
        goal: "interview-prep",
        module: "ai-systems",
        requestId: "c-7",
      }),
    );
    expect(result.body).toMatchObject({ status: "written", errors: 0 });
    expect(result.body.paths).toContain(`${MODULES}/04-ai-systems.md`);
    expect(await read(root, `${MODULES}/04-ai-systems.md`)).toContain(
      "  - architecture/load-shedding\n",
    );
  });

  it("leaves the module as it is when it already plans the path", async () => {
    const root = await goalsCopy();
    const before = await read(root, FOUNDATIONS);
    const session = await connect(root);
    const result = await session.call(
      "create_topic",
      topicInput("capacity-estimation", {
        title: "Capacity estimation",
        goal: "interview-prep",
        module: "foundations",
        requestId: "c-2",
      }),
    );
    expect(result.body).toMatchObject({ status: "written", errors: 0 });
    expect(result.body.paths).not.toContain(FOUNDATIONS);
    expect(await read(root, FOUNDATIONS)).toBe(before);
  });

  it("writes neither the topic nor the module when the write is blocked", async () => {
    const root = await goalsCopy();
    const before = await snapshotTree(root);
    const session = await connect(root);
    const result = await session.call(
      "create_topic",
      topicInput("load-shedding", {
        // Over the byte limit of a topic index: an error of the topic, so the module must stay too.
        keyIdea: "A service sheds load on purpose. ".repeat(200),
        goal: "interview-prep",
        module: "runtime",
        requestId: "c-3",
      }),
    );
    expect(result.body).toMatchObject({ status: "blocked" });
    expect(result.body.errors).toBeGreaterThan(0);
    expect(withoutRequests(await snapshotTree(root))).toEqual(before);
  });

  it("refuses an unknown goal or module and a goal without its module", async () => {
    const root = await goalsCopy();
    const before = await snapshotTree(root);
    const session = await connect(root);
    const goal = await session.call(
      "create_topic",
      topicInput("load-shedding", {
        goal: "no-such-goal",
        module: "runtime",
        requestId: "c-4",
      }),
    );
    expect(goal.isError).toBe(true);
    expect(goal.body).toMatchObject({ code: "GOAL_NOT_FOUND" });
    expect(goal.body.hint).toContain("goal_status");
    const module = await session.call(
      "create_topic",
      topicInput("load-shedding", {
        goal: "interview-prep",
        module: "no-such-module",
        requestId: "c-5",
      }),
    );
    expect(module.body).toMatchObject({ code: "MODULE_NOT_FOUND" });
    const alone = await session.call(
      "create_topic",
      topicInput("load-shedding", { goal: "interview-prep", requestId: "c-6" }),
    );
    expect(alone.body).toMatchObject({
      code: "INPUT_INVALID",
      field: "module",
    });
    expect(withoutRequests(await snapshotTree(root))).toEqual(before);
  });
});

describe("quiz_next scoped to a goal", () => {
  const topicsOf = async (
    scope: Record<string, unknown>,
    mode = "practice",
  ): Promise<Set<string>> => {
    const session = await connect(await goalsCopy());
    const result = await session.call("quiz_next", {
      scope,
      mode,
      limit: 10,
    });
    expect(result.isError).toBe(false);
    return new Set(
      (result.body.items as { topic: string }[]).map((item) => item.topic),
    );
  };

  it("asks only items of the module's topics", async () => {
    expect(
      await topicsOf({ goal: "interview-prep", module: "foundations" }),
    ).toEqual(new Set(["architecture/backpressure"]));
    // A batch of ten fills up with backpressure cards, so each runtime topic is asked through a domain.
    expect(
      await topicsOf({
        goal: "interview-prep",
        module: "runtime",
        domain: "dotnet",
      }),
    ).toEqual(new Set(["dotnet/async-await"]));
    expect(
      await topicsOf({
        goal: "interview-prep",
        module: "runtime",
        domain: "architecture",
      }),
    ).toEqual(new Set(["architecture/backpressure"]));
    expect(await topicsOf({ goal: "polish-b1" })).toEqual(
      new Set(["lang-pl/w-restauracji"]),
    );
  });

  it("intersects the goal with a domain, and narrows the day's queue in review mode", async () => {
    expect(
      await topicsOf({ goal: "interview-prep", domain: "dotnet" }),
    ).toEqual(new Set(["dotnet/async-await"]));
    expect(await topicsOf({ goal: "polish-b1", domain: "dotnet" })).toEqual(
      new Set(),
    );
    const review = await topicsOf(
      { goal: "interview-prep", module: "foundations" },
      "review",
    );
    expect(
      [...review].every((topic) => topic === "architecture/backpressure"),
    ).toBe(true);
  });

  it("gives an empty scope for a draft module, which is not part of the plan yet", async () => {
    const root = await goalsCopy();
    const session = await connect(root);
    // A topic of the draft module that has cards: the scope stays empty all the same.
    const planned = await session.call("save_goal", {
      goal: "interview-prep",
      modules: [{ id: "ai-systems", addTopics: ["dotnet/async-await"] }],
      requestId: "d-1",
    });
    expect(planned.body).toMatchObject({ status: "written" });
    for (const mode of ["practice", "review"]) {
      const result = await session.call("quiz_next", {
        scope: { goal: "interview-prep", module: "ai-systems" },
        mode,
      });
      expect(result.body).toEqual({ items: [] });
    }
  });

  it("answers GOAL_NOT_FOUND, MODULE_NOT_FOUND and INPUT_INVALID for a module alone", async () => {
    const session = await connect(await goalsCopy());
    expect(
      (await session.call("quiz_next", { scope: { goal: "nope" } })).body,
    ).toMatchObject({ code: "GOAL_NOT_FOUND" });
    expect(
      (
        await session.call("quiz_next", {
          scope: { goal: "interview-prep", module: "nope" },
        })
      ).body,
    ).toMatchObject({ code: "MODULE_NOT_FOUND" });
    expect(
      (await session.call("quiz_next", { scope: { module: "runtime" } })).body,
    ).toMatchObject({ code: "INPUT_INVALID", field: "scope.module" });
  });
});

describe("mark_exercise", () => {
  it("ticks an exercise with today's date, once per requestId", async () => {
    const root = await goalsCopy();
    const session = await connect(root);
    const args = {
      goal: "interview-prep",
      module: "runtime",
      index: 0,
      text: RUNTIME_EXERCISE,
      requestId: "m-1",
    };
    const first = await session.call("mark_exercise", args);
    expect(first.body).toMatchObject({
      status: "written",
      goal: "interview-prep",
      paths: [RUNTIME],
      errors: 0,
    });
    expect(await read(root, RUNTIME)).toContain(
      `- [x] ${RUNTIME_EXERCISE} (2026-11-26)\n`,
    );
    const afterFirst = await snapshotTree(root);
    const retry = await session.call("mark_exercise", args);
    expect(retry.body).toEqual(first.body);
    expect(await snapshotTree(root)).toEqual(afterFirst);
    expect(
      (await read(root, REQUESTS)).trim().split("\n").filter(Boolean),
    ).toHaveLength(1);
  });

  it("writes nothing on a dry run and unticks with done: false", async () => {
    const root = await goalsCopy();
    const before = await snapshotTree(root);
    const session = await connect(root);
    const dry = await session.call("mark_exercise", {
      goal: "interview-prep",
      module: "foundations",
      index: 0,
      text: "Draw the buffer between a producer and a consumer",
      done: false,
      dryRun: true,
    });
    expect(dry.body).toMatchObject({ status: "dry-run" });
    expect(await snapshotTree(root)).toEqual(before);
    await session.call("mark_exercise", {
      goal: "interview-prep",
      module: "foundations",
      index: 0,
      text: "Draw the buffer between a producer and a consumer",
      done: false,
      requestId: "m-2",
    });
    expect(await read(root, FOUNDATIONS)).toContain(
      "- [ ] Draw the buffer between a producer and a consumer\n",
    );
  });

  it("refuses a text that no longer stands at that place with EXERCISE_CHANGED", async () => {
    const root = await goalsCopy();
    const before = await snapshotTree(root);
    const session = await connect(root);
    const result = await session.call("mark_exercise", {
      goal: "interview-prep",
      module: "runtime",
      index: 0,
      text: "Some exercise that was renamed",
      requestId: "m-3",
    });
    expect(result.isError).toBe(true);
    expect(result.body).toMatchObject({ code: "EXERCISE_CHANGED" });
    expect(result.body.hint).toContain("goal_status");
    expect(withoutRequests(await snapshotTree(root))).toEqual(before);
    const missing = await session.call("mark_exercise", {
      goal: "interview-prep",
      module: "nope",
      index: 0,
      text: RUNTIME_EXERCISE,
      requestId: "m-4",
    });
    expect(missing.body).toMatchObject({ code: "MODULE_NOT_FOUND" });
    const invalid = await session.call("mark_exercise", {
      goal: "interview-prep",
      module: "runtime",
      index: -1,
      text: RUNTIME_EXERCISE,
      requestId: "m-5",
    });
    expect(invalid.body).toMatchObject({
      code: "INPUT_INVALID",
      field: "index",
    });
  });
});

describe("goal_status", () => {
  it("lists every active goal, the one in focus first", async () => {
    const session = await connect(await goalsCopy());
    const result = await session.call("goal_status");
    const goals = result.body.goals as { goal: string; focus: boolean }[];
    expect(goals.map((goal) => [goal.goal, goal.focus])).toEqual([
      ["interview-prep", true],
      ["polish-b1", false],
    ]);
  });

  it("gives the steps and every module's exercises with the address mark_exercise takes", async () => {
    const session = await connect(await goalsCopy());
    const result = await session.call("goal_status", {
      goal: "interview-prep",
    });
    const [goal] = result.body.goals as Record<string, unknown>[];
    expect(goal).toMatchObject({
      goal: "interview-prep",
      title: "Interview prep",
      status: "active",
      focus: true,
      horizon: "2027-02-15",
      coverage: { captured: 2, total: 3 },
      steps: {
        main: {
          kind: "capture",
          module: "foundations",
          topic: "architecture/capacity-estimation",
        },
        parallel: {
          kind: "exercise",
          module: "defense",
          index: 0,
          text: "Mock interview: defend the design of a rate limiter",
        },
      },
    });
    const modules = goal?.modules as {
      id: string;
      active: boolean;
      exercises: unknown[];
    }[];
    expect(modules.map((module) => [module.id, module.active])).toEqual([
      ["foundations", true],
      ["runtime", true],
      ["ai-systems", false],
      ["defense", true],
    ]);
    expect(modules[0]?.exercises).toEqual([
      {
        index: 0,
        text: "Draw the buffer between a producer and a consumer",
        done: true,
        doneOn: "2026-12-03",
      },
    ]);
    expect(modules[1]?.exercises).toEqual([
      { index: 0, text: RUNTIME_EXERCISE, done: false },
    ]);
    // The answer is for a chat turn: numbers and addresses, never file text.
    expect(result.bytes).toBeLessThan(4000);
  });

  it("reports a named goal whatever its status and refuses an unknown one", async () => {
    const session = await connect(await goalsCopy());
    const old = await session.call("goal_status", { goal: "old-exam" });
    expect(old.body.goals).toEqual([
      expect.objectContaining({ goal: "old-exam", status: "done" }),
    ]);
    const unknown = await session.call("goal_status", { goal: "nope" });
    expect(unknown.isError).toBe(true);
    expect(unknown.body).toMatchObject({ code: "GOAL_NOT_FOUND" });
  });
});

describe("a goal folder whose name is not kebab-case", () => {
  it("is found by its folder name in goal_status, quiz_next and mark_exercise", async () => {
    const root = await goalsCopy();
    await rename(
      join(root, "goals/interview-prep"),
      join(root, "goals/Interview_Prep"),
    );
    const session = await connect(root);
    const status = await session.call("goal_status", {
      goal: "Interview_Prep",
    });
    expect(status.body.goals).toEqual([
      expect.objectContaining({ goal: "Interview_Prep" }),
    ]);
    const quiz = await session.call("quiz_next", {
      scope: { goal: "Interview_Prep", module: "foundations" },
      mode: "practice",
    });
    expect(quiz.isError).toBe(false);
    const mark = await session.call("mark_exercise", {
      goal: "Interview_Prep",
      module: "runtime",
      index: 0,
      text: RUNTIME_EXERCISE,
      requestId: "k-1",
    });
    expect(mark.body).toMatchObject({
      status: "written",
      paths: ["goals/Interview_Prep/modules/02-runtime.md"],
    });
  });

  it("is never a path: a slash, a leading dot or .. is invalid input", async () => {
    const session = await connect(await goalsCopy());
    for (const goal of ["..", ".hidden", "a/b", "interview-prep/modules"]) {
      const result = await session.call("goal_status", { goal });
      expect(result.body).toMatchObject({
        code: "INPUT_INVALID",
        field: "goal",
      });
    }
  });
});

describe("goals behind a link that leads out", () => {
  it("neither reports nor reads a goal outside the repository", async () => {
    const root = await goalsCopy();
    const outside = await tempDir();
    await cp(join(root, "goals"), outside, { recursive: true });
    await rm(join(root, "goals"), { recursive: true });
    await symlink(outside, join(root, "goals"));
    const session = await connect(root);
    const all = await session.call("goal_status");
    expect(all.body).toEqual({ goals: [] });
    expect(all.text).not.toContain("Interview prep");
    const named = await session.call("goal_status", { goal: "interview-prep" });
    expect(named.body).toMatchObject({ code: "GOAL_NOT_FOUND" });
    const quiz = await session.call("quiz_next", {
      scope: { goal: "interview-prep" },
    });
    expect(quiz.body).toMatchObject({ code: "GOAL_NOT_FOUND" });
  });
});

describe("save_goal", () => {
  const goal = {
    goal: "system-design",
    title: "System design",
    lang: "en",
    phases: [{ id: "start", title: "Start" }],
    why: "Design a service end to end in an interview.",
    readyWhen: "- I can draw a design in thirty minutes.",
    rhythm: "Fifteen minutes a day.",
    modules: [
      {
        id: "basics",
        title: "Basics",
        phase: "start",
        outcome: "I can name the parts of a service.",
        addTopics: ["architecture/backpressure"],
        addExercises: ["Draw a URL shortener"],
      },
    ],
  };

  it("checks on a dry run, writes once per requestId, and answers a call that changes nothing with no paths", async () => {
    const root = await goalsCopy();
    const before = await snapshotTree(root);
    const session = await connect(root);
    const dry = await session.call("save_goal", { ...goal, dryRun: true });
    expect(dry.body).toMatchObject({
      status: "dry-run",
      goal: "system-design",
      created: true,
      paths: [
        "goals/system-design/index.md",
        "goals/system-design/modules/01-basics.md",
      ],
    });
    expect(await snapshotTree(root)).toEqual(before);
    const first = await session.call("save_goal", {
      ...goal,
      requestId: "g-1",
    });
    expect(first.body).toMatchObject({ status: "written", errors: 0 });
    const written = await snapshotTree(root);
    const retry = await session.call("save_goal", {
      ...goal,
      requestId: "g-1",
    });
    expect(retry.body).toEqual(first.body);
    expect(await snapshotTree(root)).toEqual(written);
    const same = await session.call("save_goal", { ...goal, requestId: "g-2" });
    expect(same.body).toMatchObject({
      status: "written",
      created: false,
      paths: [],
    });
    expect(withoutRequests(await snapshotTree(root))).toEqual(
      withoutRequests(written),
    );
  });

  it("answers PATH_OUTSIDE_CONTENT when goals/ is a link that leads out", async () => {
    const root = await goalsCopy();
    const outside = await tempDir();
    await rm(join(root, "goals"), { recursive: true });
    await symlink(outside, join(root, "goals"));
    const session = await connect(root);
    const result = await session.call("save_goal", {
      ...goal,
      requestId: "g-3",
    });
    expect(result.isError).toBe(true);
    expect(result.body).toMatchObject({ code: "PATH_OUTSIDE_CONTENT" });
    expect(await snapshotTree(outside)).toEqual({});
  });
});
