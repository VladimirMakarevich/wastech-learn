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
 * A golden copy with the test goals under `goals/`. The goals have their own fixture: golden is a byte
 * copy of the content repository, and a goal in focus there would change the order of new cards in every
 * other test.
 */
export const goalsCopy = async (): Promise<string> => {
  const dir = await goldenCopy();
  await cp(GOALS, join(dir, "goals"), { recursive: true });
  return dir;
};

const GLOSSARY = fileURLToPath(
  new URL("../../../fixtures/glossary", import.meta.url),
);

/**
 * A golden copy with the test glossaries laid over its topics. They have their own fixture for the same
 * reason as the goals: golden is a byte copy of the content repository.
 */
export const glossaryCopy = async (): Promise<string> => {
  const dir = await goldenCopy();
  await cp(GLOSSARY, dir, { recursive: true });
  return dir;
};

const BILINGUAL = fileURLToPath(
  new URL("../../../fixtures/bilingual", import.meta.url),
);

/**
 * A golden copy with second texts, and two goals over them, laid over its topics. A fixture of its own, so
 * the bundle of golden itself keeps proving that content without a second language did not change.
 */
export const bilingualCopy = async (): Promise<string> => {
  const dir = await goldenCopy();
  await cp(BILINGUAL, dir, { recursive: true });
  return dir;
};
