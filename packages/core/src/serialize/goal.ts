import { YAMLMap, YAMLSeq, isMap, isScalar, isSeq, parseDocument } from "yaml";
import { exerciseItems } from "../parse/goals.js";
import { parseMarkdown } from "../parse/markdown.js";
import type { GoalPhase, GoalTopicEntry } from "../schema/front-matter.js";
import type { SaveGoalInput, SaveGoalModule } from "../schema/mcp/content.js";
import {
  frontMatterBlock,
  frontMatterText,
  sectionMarkdown,
  withFrontMatterBlock,
  withFrontMatterValue,
  withSection,
  type ContentDocument,
} from "./document.js";
import { resolveRelative } from "../paths.js";
import { markdownLink, oneLine } from "./inline.js";

export interface ExerciseMark {
  /** Place among the module's exercises, from zero. */
  readonly index: number;
  /** The text the caller saw there; another text means the list changed meanwhile. */
  readonly text: string;
  readonly done: boolean;
  /** `YYYY-MM-DD` written after an exercise that becomes done. */
  readonly date: string;
}

/**
 * The module with one exercise ticked or unticked: `- [x] <text> (<date>)` or `- [ ] <text>`. Only the
 * checkbox and the end of the first paragraph change, so notes under the item stay as written. An
 * exercise already in the asked state keeps its date. `undefined` when the position holds no exercise
 * or another text: the file was edited since the caller read it, and guessing which item was meant
 * could tick the wrong one.
 */
export const withExerciseMark = (
  document: ContentDocument,
  mark: ExerciseMark,
): ContentDocument | undefined => {
  const section = document.sections.find(
    (candidate) => candidate.name === "Exercises",
  );
  if (section === undefined) return undefined;
  const { markdown } = section;
  const item = exerciseItems(markdown)[mark.index];
  if (item?.text !== mark.text) return undefined;
  if (item.done === mark.done) return document;
  const marker = markdown
    .slice(item.start, item.textStart)
    .replace(/\[[ xX]\]/, mark.done ? "[x]" : "[ ]");
  const text = mark.done ? `${item.text} (${mark.date})` : item.text;
  const edited = `${markdown.slice(0, item.start)}${marker}${text}${markdown.slice(item.textEnd)}`;
  return {
    ...document,
    sections: document.sections.map((candidate) =>
      candidate === section ? { ...candidate, markdown: edited } : candidate,
    ),
  };
};

const PASSPORT_SECTIONS = ["Why", "Ready when", "Rhythm", "Modules"];
const MODULE_SECTIONS = ["Outcome", "Exercises"];

// Long titles stay on one line, as in the rest of the front matter written by tools. A flow map is
// written `{ id: core, title: Core }`, as the format page and the fixtures show it.
const YAML_OPTIONS = { lineWidth: 0 } as const;

/** What `save_goal` may change in a passport; `focus` is here only for this goal's own key. */
export type GoalPassportPatch = Pick<
  SaveGoalInput,
  | "title"
  | "lang"
  | "status"
  | "horizon"
  | "phases"
  | "why"
  | "readyWhen"
  | "rhythm"
  | "focus"
>;

/** A module file of a goal for the passport's `## Modules`, by its repository path. */
export interface ModuleLink {
  readonly title: string;
  readonly file: string;
}

const flowMap = (value: object): YAMLMap => {
  const map = new YAMLMap();
  for (const [key, item] of Object.entries(value))
    if (item !== undefined) map.set(key, item);
  // Each entry stays one readable line, `- { id: core, title: Core }`, as the format page shows.
  map.flow = true;
  return map;
};

const phasesBlock = (phases: readonly GoalPhase[]): string => {
  const document = parseDocument("phases: []");
  const seq = new YAMLSeq();
  for (const phase of phases) seq.items.push(flowMap(phase));
  document.set("phases", seq);
  return document.toString(YAML_OPTIONS).trimEnd();
};

const topicEntryPath = (entry: GoalTopicEntry): string =>
  typeof entry === "string" ? entry : entry.path;

const itemPath = (item: unknown): string | undefined => {
  if (isScalar(item)) return String(item.value);
  if (isMap(item)) {
    const path = item.get("path");
    return typeof path === "string" ? path : undefined;
  }
  return undefined;
};

/**
 * The module with topics added at the end of `topics` and topics taken out by path. The key is edited as
 * YAML, so the entries that stay keep their quotes, comments and flow or block form, and items stay at
 * column 0 when the author wrote them there; spacing inside a flow map follows the format page. A path
 * already listed is not added twice, so a retried write changes nothing.
 */
export const withModuleTopics = (
  document: ContentDocument,
  add: readonly GoalTopicEntry[],
  remove: readonly string[],
): ContentDocument => {
  if (add.length === 0 && remove.length === 0) return document;
  const block = frontMatterBlock(document, "topics");
  const yaml = parseDocument(block ?? "topics: []");
  const current = yaml.get("topics", true);
  const seq = isSeq(current) ? current : new YAMLSeq();
  // An empty `[]` or a missing key becomes a block list, the form the format page uses.
  if (seq.items.length === 0) seq.flow = false;
  const removed = new Set(remove);
  const kept = seq.items.filter((item) => {
    const path = itemPath(item);
    return path === undefined || !removed.has(path);
  });
  const listed = new Set(kept.map(itemPath));
  let changed = kept.length !== seq.items.length;
  seq.items = kept;
  for (const entry of add) {
    const path = topicEntryPath(entry);
    if (listed.has(path)) continue;
    listed.add(path);
    seq.items.push(
      typeof entry === "string" ? yaml.createNode(entry) : flowMap(entry),
    );
    changed = true;
  }
  if (!changed) return document;
  yaml.set("topics", seq);
  return withFrontMatterBlock(
    document,
    "topics",
    yaml
      .toString({
        ...YAML_OPTIONS,
        indentSeq: !/^- /m.test(block ?? ""),
      })
      .trimEnd(),
  );
};

const withTitle = (
  document: ContentDocument,
  title: string,
): ContentDocument => {
  const heading = `# ${oneLine(title)}`;
  const lines = document.head === "" ? [] : document.head.split("\n");
  const at = lines.findIndex((line) => /^#\s/.test(line));
  if (at === -1)
    return {
      ...document,
      head: document.head === "" ? heading : `${heading}\n\n${document.head}`,
    };
  return {
    ...document,
    head: lines
      .map((line, index) => (index === at ? heading : line))
      .join("\n"),
  };
};

/**
 * Lines appended to a section: right under a list that ends it, so they continue that list, or after a
 * blank line when the section ends with something else.
 */
const appendLines = (markdown: string, lines: readonly string[]): string => {
  if (markdown === "") return lines.join("\n");
  const last = parseMarkdown(markdown).children.at(-1);
  return `${markdown}${last?.type === "list" ? "\n" : "\n\n"}${lines.join("\n")}`;
};

/**
 * The module with exercises appended as `- [ ] <text>` after the ones already there. An exercise with
 * the same text is not added again: a retry after the request expired must not double the list. Marks
 * and notes already in the section stay byte for byte.
 */
export const withAddedExercises = (
  document: ContentDocument,
  texts: readonly string[],
): ContentDocument => {
  const current = sectionMarkdown(document, "Exercises") ?? "";
  const known = new Set(exerciseItems(current).map((item) => item.text));
  const fresh: string[] = [];
  for (const text of texts.map(oneLine)) {
    if (known.has(text)) continue;
    known.add(text);
    fresh.push(`- [ ] ${text}`);
  }
  if (fresh.length === 0) return document;
  return withSection(
    document,
    "Exercises",
    appendLines(current, fresh),
    MODULE_SECTIONS,
  );
};

/** The module with the fields `save_goal` named changed and everything else as it was. */
export const withGoalModule = (
  document: ContentDocument,
  patch: SaveGoalModule,
): ContentDocument => {
  let edited = document;
  if (patch.phase !== undefined)
    edited = withFrontMatterValue(edited, "phase", patch.phase);
  if (patch.status !== undefined)
    edited = withFrontMatterValue(edited, "status", patch.status);
  edited = withModuleTopics(
    edited,
    patch.addTopics ?? [],
    patch.removeTopics ?? [],
  );
  if (patch.title !== undefined) edited = withTitle(edited, patch.title);
  if (patch.outcome !== undefined)
    edited = withSection(edited, "Outcome", patch.outcome, MODULE_SECTIONS);
  return withAddedExercises(edited, patch.addExercises ?? []);
};

/**
 * A new module file. A field left out stays out, so a module without `phase` fails validation with that
 * field named instead of being written with a guessed one; `status` starts `active`, the module of a
 * confirmed plan.
 */
export const goalModuleDocument = (patch: SaveGoalModule): ContentDocument =>
  withGoalModule(
    {
      frontMatter: frontMatterText([
        ["phase", patch.phase],
        ["status", patch.status ?? "active"],
      ]),
      head: "",
      sections: [
        { heading: "## Outcome", name: "Outcome", markdown: "" },
        { heading: "## Exercises", name: "Exercises", markdown: "" },
      ],
    },
    { ...patch, phase: undefined, status: undefined },
  );

/** The passport with the fields `save_goal` named replaced and everything else as it was. */
export const withGoalPassport = (
  document: ContentDocument,
  patch: GoalPassportPatch,
): ContentDocument => {
  let edited = document;
  if (patch.title !== undefined) {
    edited = withFrontMatterValue(edited, "title", oneLine(patch.title));
    edited = withTitle(edited, patch.title);
  }
  if (patch.lang !== undefined)
    edited = withFrontMatterValue(edited, "lang", patch.lang);
  if (patch.status !== undefined)
    edited = withFrontMatterValue(edited, "status", patch.status);
  if (patch.focus !== undefined)
    edited = withFrontMatterValue(
      edited,
      "focus",
      patch.focus ? true : undefined,
    );
  if (patch.horizon !== undefined)
    edited = withFrontMatterValue(
      edited,
      "horizon",
      patch.horizon ?? undefined,
    );
  if (patch.phases !== undefined)
    edited = withFrontMatterBlock(edited, "phases", phasesBlock(patch.phases));
  const sections = [
    ["Why", patch.why],
    ["Ready when", patch.readyWhen],
    ["Rhythm", patch.rhythm],
  ] as const;
  for (const [name, markdown] of sections)
    if (markdown !== undefined)
      edited = withSection(edited, name, markdown, PASSPORT_SECTIONS);
  return edited;
};

/**
 * A new passport with its keys in the format page's order. A required field left out stays out, so
 * validation names it; `status` starts `active`, since the plan was confirmed before the write.
 */
export const goalPassportDocument = (
  patch: GoalPassportPatch,
  meta: { readonly created: string; readonly origin: string },
): ContentDocument => {
  const keys = frontMatterText([
    ["title", patch.title === undefined ? undefined : oneLine(patch.title)],
    ["lang", patch.lang],
    ["status", patch.status ?? "active"],
    ["focus", patch.focus === true ? true : undefined],
    ["created", meta.created],
    ["horizon", patch.horizon ?? undefined],
    ["origin", meta.origin],
  ]);
  return withGoalPassport(
    {
      frontMatter:
        patch.phases === undefined
          ? keys
          : `${keys}\n${phasesBlock(patch.phases)}`,
      head: "",
      sections: [{ heading: "## Modules", name: "Modules", markdown: "" }],
    },
    {
      ...patch,
      lang: undefined,
      status: undefined,
      focus: undefined,
      horizon: undefined,
      phases: undefined,
    },
  );
};

// Module files live under the passport's folder, so the link is the path below it.
const relativeTo = (passportFile: string, file: string): string => {
  const dir = passportFile.slice(0, passportFile.lastIndexOf("/") + 1);
  return file.startsWith(dir) ? file.slice(dir.length) : file;
};

// An inline link `[text](url)`; the url is resolved, so `./modules/02-runtime.md` names the same file.
const INLINE_LINK = /\[(?:\\.|[^\]\\])*\]\(([^()\s]+)\)/g;

/**
 * The passport with a link in `## Modules` for each given module: a module not listed yet is appended,
 * a module already listed keeps its line, its place and the url as the author wrote it, with the title
 * refreshed, and a note after the link on the same line stays.
 */
export const withModuleLinks = (
  document: ContentDocument,
  passportFile: string,
  links: readonly ModuleLink[],
): ContentDocument => {
  if (links.length === 0) return document;
  const current = sectionMarkdown(document, "Modules") ?? "";
  const lines = current === "" ? [] : current.split("\n");
  const added: string[] = [];
  const linksTo = (line: string, file: string): boolean =>
    [...line.matchAll(INLINE_LINK)].some(
      (match) => resolveRelative(passportFile, match[1] ?? "") === file,
    );
  for (const link of links) {
    const index = lines.findIndex((line) => linksTo(line, link.file));
    if (index === -1) {
      added.push(
        `- ${markdownLink(link.title, relativeTo(passportFile, link.file))}`,
      );
      continue;
    }
    let done = false;
    lines[index] = (lines[index] ?? "").replace(
      INLINE_LINK,
      (whole, url: string) => {
        if (done || resolveRelative(passportFile, url) !== link.file)
          return whole;
        done = true;
        return markdownLink(link.title, url);
      },
    );
  }
  const kept = lines.join("\n");
  const markdown = added.length === 0 ? kept : appendLines(kept, added);
  if (markdown === current) return document;
  return withSection(document, "Modules", markdown, PASSPORT_SECTIONS);
};
