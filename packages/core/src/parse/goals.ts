import type { List } from "mdast";
import { toString } from "mdast-util-to-string";
import type { Finding } from "../finding.js";
import { compareSlugs } from "../goal-fallbacks.js";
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
/** `goals/<slug>/modules/NN-<id>.md`: the only files that are modules of a goal. */
export const GOAL_MODULE_FILE =
  /^goals\/([^/]+)\/modules\/(\d+)-([a-z0-9][a-z0-9-]*)\.md$/;
const DONE_ON = /\s+\((\d{4}-\d{2}-\d{2})\)$/;
const TASK_MARKER = /^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\][ \t]?/;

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

/** A task item of `## Exercises` with where its checkbox and its first paragraph sit in the section. */
export interface ExerciseItem {
  readonly done: boolean;
  /** Offset of the item's marker, `-` or `*`, in the section's Markdown. */
  readonly start: number;
  /** Offsets of the first paragraph: the text after the checkbox, with the date of a done item. */
  readonly textStart: number;
  readonly textEnd: number;
  /** 1-based line of the item within the section's Markdown. */
  readonly line: number;
  /** The text without the checkbox and, when done, without the date. */
  readonly text: string;
  /** The text as a reader sees it, without Markdown marks: for a step line that is not rendered. */
  readonly plain: string;
  readonly doneOn: string | undefined;
}

/**
 * The exercises of a `## Exercises` section's Markdown. Only top-level `- [ ]` and `- [x]` items are
 * exercises: a plain item or a nested list is the author's note, and counting it would shift the
 * position a writer addresses an exercise by. Reader and writer share this scan, so both count alike.
 */
export const exerciseItems = (markdown: string): ExerciseItem[] => {
  const lists = parseMarkdown(markdown).children.filter(
    (node): node is List => node.type === "list",
  );
  return lists.flatMap((list) =>
    list.children.flatMap((item): ExerciseItem[] => {
      if (typeof item.checked !== "boolean") return [];
      const paragraph = item.children[0];
      const start = item.position?.start.offset ?? 0;
      // The paragraph's own start is not trusted: when the text opens with inline markup (code, bold, a
      // link) the parser leaves it at the checkbox, so the box is found in the source instead.
      const box = TASK_MARKER.exec(markdown.slice(start));
      const textStart = start + (box?.[0].length ?? 0);
      const textEnd = Math.max(
        paragraph?.position?.end.offset ?? textStart,
        textStart,
      );
      const source = markdown.slice(textStart, textEnd).trim();
      const line = item.position?.start.line ?? 1;
      // The date is part of the mark, not of the exercise: unticking removes it, and the text a writer
      // compares stays the same either way.
      const date = item.checked ? DONE_ON.exec(source) : null;
      const text = date === null ? source : source.slice(0, date.index);
      return [
        {
          done: item.checked,
          start,
          textStart,
          textEnd,
          line,
          text,
          plain: toString(parseMarkdown(text)).replace(/\s+/g, " ").trim(),
          doneOn: date?.[1],
        },
      ];
    }),
  );
};

/** Reads the task items of `## Exercises` as the model holds them. */
export const readExercises = (section: Section | undefined): GoalExercise[] =>
  section === undefined
    ? []
    : exerciseItems(section.markdown).map((item) => ({
        text: item.text,
        plain: item.plain,
        done: item.done,
        doneOn: item.doneOn,
        line: section.contentLine + item.line - 1,
      }));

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
  for (const file of sortedPaths(files, GOAL_MODULE_FILE)) {
    const [, slug = "", order = "", id = ""] =
      GOAL_MODULE_FILE.exec(file) ?? [];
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
