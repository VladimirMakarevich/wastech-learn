import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach } from "vitest";

export const GOLDEN = fileURLToPath(
  new URL("../../../fixtures/golden", import.meta.url),
);

export const GOALS = fileURLToPath(
  new URL("../../../fixtures/goals", import.meta.url),
);

const CANONICAL_PRESET = fileURLToPath(
  new URL("../../core/preset/content.mdlint.jsonc", import.meta.url),
);

const created: string[] = [];

afterEach(async () => {
  await Promise.all(
    created.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

/** A fresh empty folder, removed after the test, so no test ever writes next to the real fixtures. */
export const tempDir = async (): Promise<string> => {
  const dir = await mkdtemp(join(tmpdir(), "wastech-learn-"));
  created.push(dir);
  return dir;
};

/** A throwaway copy of the golden sample for tests that edit or write files. */
export const goldenCopy = async (): Promise<string> => {
  const dir = await tempDir();
  await cp(GOLDEN, dir, { recursive: true });
  return dir;
};

/**
 * A golden copy with the test goals under `goals/` and the canonical preset as its mdlint config. The
 * goals live in their own fixture because golden is a byte copy of the content repository, and a goal in
 * focus there would change the order of new cards in every other test; the preset comes along because
 * the copy in golden predates the goal rules.
 */
export const goalsCopy = async (): Promise<string> => {
  const dir = await goldenCopy();
  await cp(GOALS, join(dir, "goals"), { recursive: true });
  await cp(CANONICAL_PRESET, join(dir, "wastech-mdlint.config.json"));
  return dir;
};
