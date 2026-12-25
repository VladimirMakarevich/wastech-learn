import { runGit } from "./git/run.js";

// Not a git repository, no commit yet, git missing, or the file is new: there is no previous version to
// compare with, and the large-edit warning simply stays silent.
const git = async (
  root: string,
  args: readonly string[],
): Promise<string | undefined> => {
  const result = await runGit(root, args);
  return result.exitCode === 0 ? result.stdout : undefined;
};

const listed = (output: string): readonly string[] =>
  output.split("\0").filter((path) => path !== "");

/**
 * Content files the last commit does not have, staged or not. The baseline leaves out both a new file and
 * an unchanged one, and a second summary written today is not a translation that fell behind. `undefined`
 * without a commit to compare with.
 */
export const readGitAdded = async (
  root: string,
): Promise<ReadonlySet<string> | undefined> => {
  const staged = await git(root, [
    "diff",
    "--name-only",
    "--diff-filter=A",
    // A renamed file is new under its name: its committed text is not found there.
    "--no-renames",
    "-z",
    "--relative",
    "HEAD",
    "--",
    "content",
  ]);
  if (staged === undefined) return undefined;
  const untracked = await git(root, [
    "ls-files",
    "--others",
    "-z",
    "--",
    "content",
  ]);
  return new Set([...listed(staged), ...listed(untracked ?? "")]);
};

/**
 * Previous text of the content files changed since the last commit, read from `HEAD`. It is the baseline
 * for the large-edit warning: what the author is about to commit compared with what is committed. Paths
 * are relative to `root`, which may sit anywhere inside the git work tree.
 */
export const readGitBaseline = async (
  root: string,
): Promise<ReadonlyMap<string, string>> => {
  const baseline = new Map<string, string>();
  const changed = await git(root, [
    "diff",
    "--name-only",
    // NUL-separated, so git prints every path verbatim instead of quoting unusual characters.
    "-z",
    "--relative",
    "HEAD",
    "--",
    "content",
  ]);
  if (changed === undefined) return baseline;
  const paths = listed(changed)
    .filter((path) => path.endsWith(".md"))
    .sort();
  for (const path of paths) {
    const text = await git(root, ["show", `HEAD:./${path}`]);
    if (text !== undefined) baseline.set(path, text);
  }
  return baseline;
};
