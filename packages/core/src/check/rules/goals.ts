import { visit } from "unist-util-visit";
import type { Finding } from "../../finding.js";
import { compareSlugs } from "../../goal-fallbacks.js";
import type { Goal, GoalModule } from "../../model.js";
import type { ContentFiles } from "../../parse/doc.js";
import { frontMatterFieldLine } from "../../parse/front-matter.js";
import { parseMarkdown } from "../../parse/markdown.js";
import { findSection } from "../../parse/sections.js";
import { resolveRelative } from "../../paths.js";

const fieldLine = (files: ContentFiles, file: string, field: string): number =>
  frontMatterFieldLine(files.get(file) ?? "", field);

const fileName = (path: string): string =>
  path.slice(path.lastIndexOf("/") + 1);

const checkPhases = (goal: Goal, files: ContentFiles): Finding[] => {
  const phases = new Set(
    goal.index.frontMatter.phases.map((phase) => phase.id),
  );
  return goal.modules
    .filter((module) => !phases.has(module.frontMatter.phase))
    .map((module) => ({
      ruleId: "goal-phase-unknown",
      severity: "error",
      file: module.file,
      line: fieldLine(files, module.file, "phase"),
      params: { phase: module.frontMatter.phase },
    }));
};

/** The number orders modules and the id names them: two files sharing either leave both ambiguous. */
const checkDuplicates = (goal: Goal): Finding[] => {
  const byFile = [...goal.modules].sort((a, b) => compareSlugs(a.file, b.file));
  const findings: Finding[] = [];
  byFile.forEach((module, index) => {
    const earlier = byFile
      .slice(0, index)
      .find((other) => other.order === module.order || other.id === module.id);
    if (earlier === undefined) return;
    findings.push({
      ruleId: "goal-module-duplicate",
      severity: "error",
      file: module.file,
      line: 1,
      params: { other: fileName(earlier.file) },
    });
  });
  return findings;
};

interface ModuleLink {
  readonly url: string;
  readonly target: string | undefined;
  readonly line: number;
}

const moduleLinks = (goal: Goal): ModuleLink[] => {
  const section = findSection(goal.index.sections, "Modules");
  if (section === undefined) return [];
  const links: ModuleLink[] = [];
  visit(parseMarkdown(section.markdown), "link", (link) => {
    links.push({
      url: link.url,
      target: resolveRelative(goal.index.file, link.url),
      line: section.contentLine + (link.position?.start.line ?? 1) - 1,
    });
  });
  return links;
};

/**
 * `## Modules` is the passport's table of contents, kept by the tools: a link to nothing and a module the
 * passport forgot both mean the two went apart. The screen still shows every module file.
 */
const checkModuleList = (goal: Goal, files: ContentFiles): Finding[] => {
  const links = moduleLinks(goal);
  const missing = links
    .filter((link) => link.target !== undefined && !files.has(link.target))
    .map((link): Finding => ({
      ruleId: "goal-module-link-missing",
      severity: "error",
      file: goal.index.file,
      line: link.line,
      params: { link: link.url },
    }));
  const listed = new Set(links.map((link) => link.target));
  const unlisted = goal.modules
    .filter((module: GoalModule) => !listed.has(module.file))
    .map((module): Finding => ({
      ruleId: "goal-module-unlisted",
      severity: "error",
      file: module.file,
      line: 1,
      params: { index: goal.index.file },
    }));
  return [...missing, ...unlisted];
};

/**
 * Focus decides which new cards come first in every host, so it must name one goal. The fallback rules
 * already pick one; these findings tell the author which `focus: true` does nothing.
 */
const checkFocus = (goals: readonly Goal[], files: ContentFiles): Finding[] => {
  const asking = [...goals]
    .filter((goal) => goal.index.frontMatter.focus === true)
    .sort((a, b) => compareSlugs(a.slug, b.slug));
  const active = asking.filter(
    (goal) => goal.index.frontMatter.status === "active",
  );
  const [first] = active;
  const multiple = active.slice(1).map((goal): Finding => ({
    ruleId: "goal-focus-multiple",
    severity: "error",
    file: goal.index.file,
    line: fieldLine(files, goal.index.file, "focus"),
    params: { goal: first?.slug ?? "" },
  }));
  const inactive = asking
    .filter((goal) => goal.index.frontMatter.status !== "active")
    .map((goal): Finding => ({
      ruleId: "goal-focus-inactive",
      severity: "warning",
      file: goal.index.file,
      line: fieldLine(files, goal.index.file, "focus"),
      params: { status: goal.index.frontMatter.status },
    }));
  return [...multiple, ...inactive];
};

/**
 * Errors between the files of a goal. Unlike a schema error they do not keep a goal out of the model or
 * the bundle: the fallback rules show it anyway, so a typo in a plan never stops review.
 */
export const checkGoals = (
  goals: readonly Goal[],
  files: ContentFiles,
): readonly Finding[] => [
  ...goals.flatMap((goal) => [
    ...checkPhases(goal, files),
    ...checkDuplicates(goal),
    ...checkModuleList(goal, files),
  ]),
  ...checkFocus(goals, files),
];
