import type { List } from "mdast";
import type { Finding } from "../finding.js";
import type { Goal, GoalExercise, GoalModule, GoalTopicRef } from "../model.js";
import {
  goalIndexFrontMatterSchema,
  goalModuleFrontMatterSchema,
  type GoalModuleFrontMatter,
} from "../schema/front-matter.js";
import { parseDoc, sortedPaths, type ContentFiles } from "./doc.js";
import { parseMarkdown } from "./markdown.js";
import { findSection, type Section } from "./sections.js";

const GOAL_INDEX = /^goals\/([^/]+)\/index\.md$/;
const GOAL_MODULE = /^goals\/([^/]+)\/modules\/(\d+)-([a-z0-9][a-z0-9-]*)\.md$/;
const DONE_ON = /\s+\((\d{4}-\d{2}-\d{2})\)$/;

export const compareSlugs = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

export interface ParsedGoals {
  readonly goals: readonly Goal[];
  readonly findings: readonly Finding[];
}

const topicRefs = (frontMatter: GoalModuleFrontMatter): GoalTopicRef[] =>
  frontMatter.topics.map((entry) =>
    typeof entry === "string"
      ? { path: entry, title: undefined }
      : { path: entry.path, title: entry.title },
  );

/**
 * Reads the task items of `## Exercises`. Only top-level `- [ ]` and `- [x]` items are exercises: a plain
 * item or a nested list is the author's note, and counting it would shift the position a writer
 * addresses an exercise by.
 */
export const readExercises = (section: Section | undefined): GoalExercise[] => {
  if (section === undefined) return [];
  const lists = parseMarkdown(section.markdown).children.filter(
    (node): node is List => node.type === "list",
  );
  return lists.flatMap((list) =>
    list.children.flatMap((item): GoalExercise[] => {
      if (typeof item.checked !== "boolean") return [];
      const paragraph = item.children[0];
      const start = paragraph?.position?.start.offset ?? 0;
      const end = paragraph?.position?.end.offset ?? start;
      const source = section.markdown.slice(start, end).trim();
      const line = section.contentLine + (item.position?.start.line ?? 1) - 1;
      if (!item.checked)
        return [{ text: source, done: false, doneOn: undefined, line }];
      // The date is part of the mark, not of the exercise: unticking removes it, and the text a writer
      // compares stays the same either way.
      const date = DONE_ON.exec(source);
      return [
        {
          text: date === null ? source : source.slice(0, date.index),
          done: true,
          doneOn: date?.[1],
          line,
        },
      ];
    }),
  );
};

/**
 * Parses `goals/<slug>/index.md` and `goals/<slug>/modules/NN-<id>.md` into goals. A schema error is a
 * finding with the file and the field, like a topic's, and keeps that file out; a module whose passport
 * is missing or broken is reported too, so a goal never disappears without a word. Only files named
 * `NN-<id>.md` are modules: the number orders them and the id names them.
 */
export const parseGoals = (files: ContentFiles): ParsedGoals => {
  const findings: Finding[] = [];
  const goals = new Map<string, Goal>();

  for (const file of sortedPaths(files, GOAL_INDEX)) {
    const [, slug = ""] = GOAL_INDEX.exec(file) ?? [];
    const index = parseDoc(
      file,
      files.get(file) ?? "",
      goalIndexFrontMatterSchema,
    );
    if (!index.ok) {
      findings.push(index.finding);
      continue;
    }
    goals.set(slug, {
      slug,
      dir: `goals/${slug}`,
      index: index.doc,
      modules: [],
    });
  }

  const modules = new Map<string, GoalModule[]>();
  for (const file of sortedPaths(files, GOAL_MODULE)) {
    const [, slug = "", order = "", id = ""] = GOAL_MODULE.exec(file) ?? [];
    if (!goals.has(slug)) {
      findings.push({
        ruleId: "goal-missing",
        severity: "error",
        file,
        params: { goal: slug },
      });
      continue;
    }
    const doc = parseDoc(
      file,
      files.get(file) ?? "",
      goalModuleFrontMatterSchema,
    );
    if (!doc.ok) {
      findings.push(doc.finding);
      continue;
    }
    const { frontMatter, sections, title } = doc.doc;
    const list = modules.get(slug) ?? [];
    list.push({
      file,
      id,
      order: Number(order),
      frontMatter,
      title,
      sections,
      topics: topicRefs(frontMatter),
      exercises: readExercises(findSection(sections, "Exercises")),
    });
    modules.set(slug, list);
  }

  // Code-unit order, as `sortedPaths` gives: unlike a locale comparison it never depends on the
  // runtime's collation data, so "the first goal by slug" is the same goal everywhere.
  const parsed = [...goals.values()]
    .sort((a, b) => compareSlugs(a.slug, b.slug))
    .map((goal): Goal => {
      const phases = goal.index.frontMatter.phases.map((phase) => phase.id);
      const rank = (module: GoalModule): number => {
        const at = phases.indexOf(module.frontMatter.phase);
        return at === -1 ? phases.length : at;
      };
      const sorted = [...(modules.get(goal.slug) ?? [])].sort(
        (a, b) =>
          rank(a) - rank(b) || a.order - b.order || compareSlugs(a.id, b.id),
      );
      return { ...goal, modules: sorted };
    });
  return { goals: parsed, findings };
};
