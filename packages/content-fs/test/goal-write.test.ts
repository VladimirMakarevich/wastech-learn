import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { seededRng } from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import {
  nodeTransactionFs,
  openWorkspace,
  readGitState,
  setExercise,
  setFocus,
  suggestCommitMessage,
  syncRepository,
  type TransactionFs,
  type Workspace,
} from "../src/index.js";
import { git, goldenRemote } from "./git-repo.js";
import { goalsCopy } from "./helpers.js";

const RUNTIME = "goals/interview-prep/modules/02-runtime.md";
const PREP = "goals/interview-prep/index.md";
const POLISH = "goals/polish-b1/index.md";
const EXERCISE = "Walk through a bounded channel in a small console app";

const workspaceOn = (root: string, transactionFs?: TransactionFs): Workspace =>
  openWorkspace({
    root,
    // Late evening in Warsaw is already the next day there: the date must follow the config's zone.
    now: () => new Date("2026-12-09T23:30:00.000Z"),
    random: seededRng(5),
    ...(transactionFs === undefined ? {} : { transactionFs }),
  });

const read = (root: string, path: string): Promise<string> =>
  readFile(join(root, path), "utf8");

const tick = (workspace: Workspace, done: boolean, text = EXERCISE) =>
  setExercise(workspace, {
    goal: "interview-prep",
    module: "runtime",
    index: 0,
    text,
    done,
  });

describe("ticking an exercise", () => {
  it("ticks it with today's date in the config's zone and unticks it back to the same file", async () => {
    const root = await goalsCopy();
    const workspace = workspaceOn(root);
    const before = await read(root, RUNTIME);
    const ticked = await tick(workspace, true);
    expect(ticked.status).toBe("written");
    expect(ticked.result).toEqual({
      goal: "interview-prep",
      paths: [RUNTIME],
    });
    expect(await read(root, RUNTIME)).toBe(
      before.replace(`- [ ] ${EXERCISE}`, `- [x] ${EXERCISE} (2026-12-10)`),
    );
    expect((await tick(workspace, false)).status).toBe("written");
    expect(await read(root, RUNTIME)).toBe(before);
  }, 30_000);

  it("refuses an exercise whose text changed in the file and writes nothing", async () => {
    const root = await goalsCopy();
    const edited = (await read(root, RUNTIME)).replace(
      EXERCISE,
      "Walk through an unbounded channel",
    );
    await writeFile(join(root, RUNTIME), edited);
    await expect(tick(workspaceOn(root), true)).rejects.toMatchObject({
      code: "exercise-changed",
      subject: "runtime",
    });
    expect(await read(root, RUNTIME)).toBe(edited);
  }, 30_000);

  it("ticks an exercise in a module the passport does not link yet", async () => {
    const root = await goalsCopy();
    const extra = "goals/interview-prep/modules/05-extra.md";
    // Shown by the fallback rules; `check` reports the missing link, which the tick did not cause.
    await writeFile(
      join(root, extra),
      [
        "---",
        "phase: core",
        "status: active",
        "---",
        "",
        "# Extra",
        "",
        "## Outcome",
        "",
        "I can do the extra thing.",
        "",
        "## Exercises",
        "",
        "- [ ] Do the extra thing",
        "",
      ].join("\n"),
    );
    const outcome = await setExercise(workspaceOn(root), {
      goal: "interview-prep",
      module: "extra",
      index: 0,
      text: "Do the extra thing",
      done: true,
    });
    expect(outcome.status).toBe("written");
    expect(await read(root, extra)).toContain(
      "- [x] Do the extra thing (2026-12-10)",
    );
  }, 30_000);

  it("leaves a module laid out by hand as it is when the exercise is already in the asked state", async () => {
    const root = await goalsCopy();
    const spaced = (await read(root, RUNTIME)).replace(
      "## Exercises\n\n",
      "## Exercises\n\n\n",
    );
    await writeFile(join(root, RUNTIME), spaced);
    const outcome = await tick(workspaceOn(root), false);
    expect(outcome.status).toBe("written");
    expect(outcome.result.paths).toEqual([]);
    expect(await read(root, RUNTIME)).toBe(spaced);
  }, 30_000);

  it("names a goal or a module that is not there", async () => {
    const root = await goalsCopy();
    const workspace = workspaceOn(root);
    await expect(
      setExercise(workspace, {
        goal: "no-such-goal",
        module: "runtime",
        index: 0,
        text: EXERCISE,
        done: true,
      }),
    ).rejects.toMatchObject({ code: "goal-not-found" });
    await expect(
      setExercise(workspace, {
        goal: "interview-prep",
        module: "no-such-module",
        index: 0,
        text: EXERCISE,
        done: true,
      }),
    ).rejects.toMatchObject({ code: "module-not-found" });
  }, 30_000);
});

describe("moving the focus", () => {
  it("writes both passports in one write: the new goal gains focus, the old one loses the field", async () => {
    const root = await goalsCopy();
    const workspace = workspaceOn(root);
    const prep = await read(root, PREP);
    const outcome = await setFocus(workspace, {
      goal: "polish-b1",
      focus: true,
    });
    expect(outcome.status).toBe("written");
    expect(outcome.result.paths).toEqual([POLISH, PREP]);
    expect(await read(root, POLISH)).toMatch(/^focus: true$/m);
    expect(await read(root, PREP)).toBe(prep.replace("focus: true\n", ""));
    const { model } = (await workspace.snapshot()).parsed;
    expect(
      model.goals
        .filter((goal) => goal.index.frontMatter.focus === true)
        .map((goal) => goal.slug),
    ).toEqual(["polish-b1"]);
  }, 30_000);

  it("takes the focus off a goal and leaves the others alone", async () => {
    const root = await goalsCopy();
    const polish = await read(root, POLISH);
    const prep = await read(root, PREP);
    await setFocus(workspaceOn(root), { goal: "interview-prep", focus: false });
    expect(await read(root, PREP)).toBe(prep.replace("focus: true\n", ""));
    expect(await read(root, POLISH)).toBe(polish);
  }, 30_000);

  it("leaves no goal in focus when the goal holding it gives it up while another passport asks too", async () => {
    const root = await goalsCopy();
    const polish = await read(root, POLISH);
    const prep = await read(root, PREP);
    // Two passports asking for the focus, as a merge of two devices leaves them; the first by slug holds it.
    await writeFile(
      join(root, POLISH),
      polish.replace("status: active\n", "status: active\nfocus: true\n"),
    );
    const workspace = workspaceOn(root);
    const outcome = await setFocus(workspace, {
      goal: "interview-prep",
      focus: false,
    });
    expect(outcome.result.paths).toEqual([PREP, POLISH]);
    expect(await read(root, PREP)).toBe(prep.replace("focus: true\n", ""));
    expect(await read(root, POLISH)).toBe(polish);
    const { model } = (await workspace.snapshot()).parsed;
    expect(
      model.goals.filter((goal) => goal.index.frontMatter.focus === true),
    ).toEqual([]);
  }, 30_000);

  it("moves the focus to a goal whose passport already has a problem the move does not touch", async () => {
    const root = await goalsCopy();
    const polish = await read(root, POLISH);
    const broken = polish.replace(
      "## Modules\n\n",
      "## Modules\n\n- [Gone](modules/09-gone.md)\n",
    );
    expect(broken).not.toBe(polish);
    await writeFile(join(root, POLISH), broken);
    const outcome = await setFocus(workspaceOn(root), {
      goal: "polish-b1",
      focus: true,
    });
    expect(outcome.status).toBe("written");
    expect(await read(root, POLISH)).toMatch(/^focus: true$/m);
  }, 30_000);

  it("refuses focus on a goal that is not active and leaves the focus where it was", async () => {
    const root = await goalsCopy();
    const archived = "goals/archived-plan/index.md";
    const before = [await read(root, archived), await read(root, PREP)];
    await expect(
      setFocus(workspaceOn(root), { goal: "archived-plan", focus: true }),
    ).rejects.toMatchObject({
      code: "goal-inactive",
      subject: "archived-plan",
    });
    expect([await read(root, archived), await read(root, PREP)]).toEqual(
      before,
    );
  }, 30_000);

  it("leaves both passports as they were when the transaction fails half way", async () => {
    const root = await goalsCopy();
    let renames = 0;
    const failing: TransactionFs = {
      ...nodeTransactionFs,
      rename: async (from, to) => {
        renames++;
        if (renames === 2) throw new Error("disk full");
        await nodeTransactionFs.rename(from, to);
      },
    };
    const before = [await read(root, POLISH), await read(root, PREP)];
    await expect(
      setFocus(workspaceOn(root, failing), { goal: "polish-b1", focus: true }),
    ).rejects.toThrow();
    expect([await read(root, POLISH), await read(root, PREP)]).toEqual(before);
  }, 30_000);
});

describe("Sync with goals", () => {
  it("lists a ticked exercise as going into the commit and commits it with the content", async () => {
    const { root, bare } = await goldenRemote(goalsCopy);
    await tick(workspaceOn(root), true);
    const state = await readGitState(root);
    expect(state.entries).toEqual([
      { path: RUNTIME, change: "modified", area: "goal" },
    ]);
    expect(suggestCommitMessage(state.entries, "desk1")).toBe(
      "chore: 1 goal from desk1",
    );
    const outcome = await syncRepository(root, "chore: 1 goal from desk1");
    expect(outcome).toEqual({
      ok: true,
      result: { committed: 1, pulled: 0, pushed: 1 },
    });
    expect(
      (await git(bare, "show", "--name-only", "--format=", "main")).trim(),
    ).toBe(RUNTIME);
  }, 30_000);
});
