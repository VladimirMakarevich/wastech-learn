import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const FIXTURES = fileURLToPath(new URL("../fixtures/", import.meta.url));

// What an editor or the OS drops next to an open file is not a fixture: it must not fail a run.
/** @param {string} name @returns {boolean} */
const editorLitter = (name) =>
  name === ".DS_Store" ||
  /\.sw[a-p]$/.test(name) ||
  name.endsWith("~") ||
  name.startsWith(".#");

/**
 * A hash per file under fixtures/, by path. Tests work on temp copies; a test that writes into the originals
 * would change the golden sample for every later run, so the run itself fails, not a later review.
 * @returns {Promise<Map<string, string>>}
 */
const fixturesHashes = async () => {
  const entries = await readdir(FIXTURES, {
    recursive: true,
    withFileTypes: true,
  });
  /** @type {Map<string, string>} */
  const hashes = new Map();
  for (const entry of entries) {
    if (entry.isDirectory() || editorLitter(basename(entry.name))) continue;
    const file = join(entry.parentPath, entry.name);
    const hash = createHash("sha256")
      .update(await readFile(file))
      .digest("hex");
    hashes.set(relative(FIXTURES, file), hash);
  }
  return hashes;
};

/**
 * Paths added, removed or changed between two scans, sorted.
 * @param {Map<string, string>} before @param {Map<string, string>} after @returns {string[]}
 */
const changedPaths = (before, after) =>
  [...new Set([...before.keys(), ...after.keys()])]
    .filter((path) => before.get(path) !== after.get(path))
    .sort();

/**
 * Global setup for Vitest and Playwright alike: both call the default export once per run and the returned
 * function after the last test.
 * @returns {Promise<() => Promise<void>>}
 */
export default async function fixturesGuard() {
  const before = await fixturesHashes();
  return async () => {
    const changed = changedPaths(before, await fixturesHashes());
    if (changed.length > 0)
      throw new Error(
        `fixtures/ changed during the test run, tests must work on temp copies: ${changed.join(", ")}`,
      );
  };
}
