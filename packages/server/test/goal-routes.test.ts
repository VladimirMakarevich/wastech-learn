import { cp, readFile, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gitStateSchema } from "@wastech-learn/core";
import { describe, expect, it } from "vitest";
import { goldenRemote } from "./git-repo.js";
import { GOALS, get, goalsCopy, post, serverOver, tempDir } from "./helpers.js";

const RUNTIME = "goals/interview-prep/modules/02-runtime.md";
const PREP = "goals/interview-prep/index.md";
const POLISH = "goals/polish-b1/index.md";
const EXERCISE = "Walk through a bounded channel in a small console app";
const TICK = JSON.stringify({
  module: "runtime",
  index: 0,
  text: EXERCISE,
  done: true,
});

const read = (root: string, path: string): Promise<string> =>
  readFile(join(root, path), "utf8");

describe("POST /api/goals/:slug/exercise", () => {
  it("ticks an exercise with today's date, unticks it, and the Sync panel lists the module file", async () => {
    const { root } = await goldenRemote(goalsCopy);
    const { server } = await serverOver(root);
    const before = await read(root, RUNTIME);
    const ticked = await post(
      server,
      "/api/goals/interview-prep/exercise",
      TICK,
    );
    expect(ticked.status).toBe(200);
    expect(await ticked.json()).toEqual({ status: "written" });
    expect(await read(root, RUNTIME)).toContain(
      `- [x] ${EXERCISE} (2026-11-26)`,
    );
    const state = gitStateSchema.parse(
      await (await get(server, "/api/git")).json(),
    );
    expect(state.entries).toEqual([
      { path: RUNTIME, change: "modified", area: "goal" },
    ]);
    expect(state.suggestedMessage).toBe("chore: 1 goal from desk1");
    const unticked = await post(
      server,
      "/api/goals/interview-prep/exercise",
      JSON.stringify({
        module: "runtime",
        index: 0,
        text: EXERCISE,
        done: false,
      }),
    );
    expect(unticked.status).toBe(200);
    expect(await read(root, RUNTIME)).toBe(before);
  }, 30_000);

  it("answers 409 exercise-changed and leaves the file when the text at that place changed", async () => {
    const root = await goalsCopy();
    const { server } = await serverOver(root);
    const edited = (await read(root, RUNTIME)).replace(
      EXERCISE,
      "Walk through an unbounded channel",
    );
    await writeFile(join(root, RUNTIME), edited);
    const response = await post(
      server,
      "/api/goals/interview-prep/exercise",
      TICK,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ code: "exercise-changed" });
    expect(await read(root, RUNTIME)).toBe(edited);
  }, 30_000);

  it("refuses a goal or module the bundle never named, a foreign page and a body out of shape", async () => {
    const root = await goalsCopy();
    // A goal folder that leads out of the repository: whether or not the bundle lists it, nothing is written.
    const outside = await tempDir();
    await cp(join(GOALS, "polish-b1"), join(outside, "polish-b1"), {
      recursive: true,
    });
    await symlink(join(outside, "polish-b1"), join(root, "goals/linked"));
    const { server } = await serverOver(root);
    const before = await read(root, RUNTIME);
    const outsideBefore = await read(
      outside,
      "polish-b1/modules/01-restaurant.md",
    );
    const status = async (
      path: string,
      body: string,
      headers: Record<string, string> = {},
    ): Promise<number> => (await post(server, path, body, headers)).status;

    const missing = await post(
      server,
      "/api/goals/no-such-goal/exercise",
      TICK,
    );
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ code: "goal-not-found" });
    expect(await status("/api/goals/../exercise", TICK)).toBe(404);
    expect(await status("/api/goals/%2E%2E/exercise", TICK)).toBe(404);
    expect(
      await status(
        "/api/goals/linked/exercise",
        JSON.stringify({
          module: "restaurant",
          index: 0,
          text: "Заказать обед вслух",
          done: false,
        }),
      ),
    ).toBe(404);
    expect(await status("/api/goals/linked/focus", '{"focus":true}')).toBe(404);
    const module = await post(
      server,
      "/api/goals/interview-prep/exercise",
      JSON.stringify({ module: "nope", index: 0, text: EXERCISE, done: true }),
    );
    expect(module.status).toBe(404);
    expect(await module.json()).toEqual({ code: "module-not-found" });
    expect(
      await status("/api/goals/interview-prep/exercise", TICK, {
        origin: "http://evil.test",
      }),
    ).toBe(403);
    expect(
      await status(
        "/api/goals/interview-prep/exercise",
        JSON.stringify({
          module: "runtime",
          index: -1,
          text: EXERCISE,
          done: true,
        }),
      ),
    ).toBe(400);
    expect(
      await status("/api/goals/interview-prep/focus", '{"focus":"yes"}'),
    ).toBe(400);
    expect(await read(root, RUNTIME)).toBe(before);
    expect(await read(outside, "polish-b1/modules/01-restaurant.md")).toBe(
      outsideBefore,
    );
  }, 30_000);
});

describe("a goal folder whose name is not kebab-case", () => {
  it("is written by its exact folder name", async () => {
    const root = await goalsCopy();
    await cp(join(GOALS, "polish-b1"), join(root, "goals/Polski_B1"), {
      recursive: true,
    });
    const file = "goals/Polski_B1/modules/01-restaurant.md";
    const { server } = await serverOver(root);
    const response = await post(
      server,
      "/api/goals/Polski_B1/exercise",
      JSON.stringify({
        module: "restaurant",
        index: 0,
        text: "Заказать обед вслух",
        done: false,
      }),
    );
    expect(await response.json()).toEqual({ status: "written" });
    expect(await read(root, file)).toContain("- [ ] Заказать обед вслух\n");
    expect(
      (await post(server, "/api/goals/polski_b1/focus", '{"focus":false}'))
        .status,
    ).toBe(404);
  }, 30_000);
});

describe("POST /api/goals/:slug/focus", () => {
  it("refuses focus on a goal that is not active with 409 goal-inactive", async () => {
    const root = await goalsCopy();
    const { server } = await serverOver(root);
    const prep = await read(root, PREP);
    const response = await post(
      server,
      "/api/goals/archived-plan/focus",
      '{"focus":true}',
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ code: "goal-inactive" });
    expect(await read(root, PREP)).toBe(prep);
  }, 30_000);

  it("moves the focus with both passports in one write", async () => {
    const root = await goalsCopy();
    const { server } = await serverOver(root);
    const prep = await read(root, PREP);
    const response = await post(
      server,
      "/api/goals/polish-b1/focus",
      '{"focus":true}',
    );
    expect(response.status).toBe(200);
    expect(await read(root, POLISH)).toMatch(/^focus: true$/m);
    expect(await read(root, PREP)).toBe(prep.replace("focus: true\n", ""));
  }, 30_000);
});
