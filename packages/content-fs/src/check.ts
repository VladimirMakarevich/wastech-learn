import {
  checkContent,
  type CheckResult,
  type LearnConfig,
} from "@wastech-learn/core";
import { readGitAdded, readGitBaseline } from "./git-baseline.js";
import { readCanonicalPreset } from "./preset.js";
import { loadConfig, loadContentFiles } from "./repo.js";

export interface RepositoryCheck extends CheckResult {
  readonly config: LearnConfig;
}

/**
 * Runs the second validation tier over a content repository on disk: the configuration first (an invalid
 * one stops the work), then every content file against the canonical preset, with the last commit as the
 * baseline for the warnings about edits.
 */
export const checkRepository = async (
  root: string,
): Promise<RepositoryCheck> => {
  const config = await loadConfig(root);
  const [files, preset, baseline, added] = await Promise.all([
    loadContentFiles(root),
    readCanonicalPreset(),
    readGitBaseline(root),
    readGitAdded(root),
  ]);
  const result = await checkContent({
    files,
    preset,
    baseline,
    ...(added === undefined ? {} : { added }),
  });
  return { ...result, config };
};
