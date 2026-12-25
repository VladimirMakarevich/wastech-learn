import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cli, goalsCopy } from "./helpers.js";

const PASSPORT = "goals/interview-prep/index.md";
const RUNTIME = "goals/interview-prep/modules/02-runtime.md";

const event = (root: string, file: string): string =>
  JSON.stringify({
    session_id: "s",
    hook_event_name: "PostToolUse",
    cwd: root,
    tool_name: "Write",
    tool_input: { file_path: join(root, file), content: "" },
    tool_response: { success: true },
  });

const edit = async (
  root: string,
  file: string,
  change: (text: string) => string,
): Promise<void> => {
  const path = join(root, file);
  await writeFile(path, change(await readFile(path, "utf8")));
};

// Golden is in one language, so `check` always ends with the list of what has no second one; these tests
// are about what stands before it.
const beforeSecondLang = (out: string): string =>
  out.split("\n\nIn one language only\n")[0] ?? "";

describe("wastech-learn check with goals", () => {
  it("lists planned topics in a Goals block and keeps exit code 0", async () => {
    const root = await goalsCopy();
    const result = await cli(["check", "--content", root, "--lang", "en"]);
    expect(result).toMatchObject({ code: 0, err: "" });
    expect(beforeSecondLang(result.out)).toBe(
      [
        "30 cards checked, no findings",
        "",
        "Goals: planned topics that are not written yet",
        "  interview-prep: 2 topics",
        "    architecture/capacity-estimation",
        "    architecture/evals",
      ].join("\n"),
    );
  }, 30_000);

  it("prints the block after the findings, in the reader's language", async () => {
    const root = await goalsCopy();
    await edit(root, RUNTIME, (text) =>
      text.replace("phase: core", "phase: later"),
    );
    const result = await cli(["check", "--content", root, "--lang", "ru"]);
    expect(result.code).toBe(1);
    expect(result.out).toContain(RUNTIME);
    expect(result.out).toContain("goal-phase-unknown");
    expect(result.out).toContain("Фазы later нет среди фаз цели");
    expect(result.out).toContain(
      "Цели: запланированные темы, которых ещё нет\n  interview-prep: 2 темы",
    );
  }, 30_000);

  it("says every planned topic is written once the plan is captured", async () => {
    const root = await goalsCopy();
    for (const file of [
      "goals/interview-prep/modules/01-foundations.md",
      "goals/interview-prep/modules/04-ai-systems.md",
    ]) {
      await edit(root, file, (text) =>
        text
          .replace(
            "  - { path: architecture/capacity-estimation, title: Capacity estimation }\n",
            "",
          )
          .replace(
            "topics:\n  - { path: architecture/evals, title: Evals }",
            "topics: []",
          ),
      );
    }
    const result = await cli(["check", "--content", root, "--lang", "pl"]);
    expect(result.code).toBe(0);
    expect(result.out).toContain("Cele: wszystkie zaplanowane tematy już są");
  }, 30_000);

  it("leaves the block out when no goal is active or draft", async () => {
    const root = await goalsCopy();
    for (const slug of ["interview-prep", "polish-b1"]) {
      await edit(root, `goals/${slug}/index.md`, (text) =>
        text
          .replace("status: active", "status: archived")
          .replace("focus: true\n", ""),
      );
    }
    const result = await cli(["check", "--content", root, "--lang", "en"]);
    expect(result.code).toBe(0);
    expect(beforeSecondLang(result.out)).toBe("30 cards checked, no findings");
  }, 30_000);
});

describe("wastech-learn hook post-tool-use on goals", () => {
  it("blocks a schema error in a goal module with exit code 2", async () => {
    const root = await goalsCopy();
    await edit(root, RUNTIME, (text) =>
      text.replace("status: active", "status: finished"),
    );
    const result = await cli(
      ["hook", "post-tool-use", "--lang", "en"],
      root,
      event(root, RUNTIME),
    );
    expect(result.code).toBe(2);
    expect(result.err).toContain(`${RUNTIME}:3 error front-matter-schema`);
    expect(result.err).toContain(
      `${RUNTIME} has findings: fix them before going on`,
    );
  }, 30_000);

  it("passes a clean goal file with exit code 0", async () => {
    const root = await goalsCopy();
    const result = await cli(
      ["hook", "post-tool-use"],
      root,
      event(root, PASSPORT),
    );
    expect(result).toMatchObject({ code: 0, err: "" });
  }, 30_000);

  it("blocks a module and a passport over the size limit with SIZE-001", async () => {
    const root = await goalsCopy();
    const filler = (count: number): string =>
      Array.from({ length: count }, (_, at) => `- note ${String(at)}`).join(
        "\n",
      );
    await edit(root, RUNTIME, (text) => `${text}\n${filler(60)}\n`);
    await edit(root, PASSPORT, (text) => `${text}\n${filler(90)}\n`);
    for (const file of [RUNTIME, PASSPORT]) {
      const result = await cli(
        ["hook", "post-tool-use", "--lang", "en"],
        root,
        event(root, file),
      );
      expect(result.code).toBe(2);
      expect(result.err).toContain(file);
      expect(result.err).toContain("error SIZE-001");
    }
  }, 30_000);
});
