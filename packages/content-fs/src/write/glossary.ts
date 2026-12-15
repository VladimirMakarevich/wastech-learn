import {
  GLOSSARY_SECTION,
  GLOSSARY_TITLE_SUFFIX,
  LearnError,
  findSection,
  glossaryDocument,
  readDocument,
  readGlossaryRows,
  termKey,
  withTermCard,
  withTerms,
  writeDocument,
  type ContentModel,
  type RememberTermInput,
  type SaveTermsInput,
} from "@wastech-learn/core";
import { calendarDate, type Workspace } from "../workspace.js";
import { applyWrite, blockedBy, type WriteOutcomeOf } from "./apply.js";
import { planNewCards } from "./cards.js";
import { topicTitle } from "./summary.js";
import { requireTopic, topicLang } from "./topic-paths.js";

/** The same term in another topic: a hint for the chat, not a finding, since a word often means more than one thing. */
export interface TermElsewhere {
  readonly term: string;
  readonly topic: string;
}

export interface SavedTerms {
  readonly path: string;
  readonly added: readonly string[];
  readonly updated: readonly string[];
  readonly unchanged: readonly string[];
  readonly elsewhere: readonly TermElsewhere[];
}

const CARD_TITLE_MAX = 120;

const glossaryPath = (dir: string): string => `${dir}/glossary.md`;

const elsewhereOf = (
  model: ContentModel,
  topic: string,
  terms: readonly string[],
): TermElsewhere[] => {
  const wanted = new Map(terms.map((term) => [termKey(term), term]));
  const found: TermElsewhere[] = [];
  for (const other of model.topics) {
    if (other.path === topic || other.glossary === undefined) continue;
    const section = findSection(other.glossary.sections, GLOSSARY_SECTION);
    for (const row of readGlossaryRows(section?.markdown ?? "").terms) {
      const term = wanted.get(termKey(row.term));
      if (term !== undefined) found.push({ term, topic: other.path });
    }
  }
  return found;
};

const unreadable = (path: string) =>
  ({
    ruleId: "front-matter-missing",
    severity: "error",
    file: path,
    line: 1,
    params: {},
  }) as const;

/**
 * Creates the topic's glossary or merges terms into it: a new term goes to the end, a known one gets the
 * new kind and definition in its own row and keeps its card. A file that cannot be read as front matter
 * plus sections is the author's text in a form the tool does not understand, so the write stops.
 */
export const saveTerms = async (
  workspace: Workspace,
  input: SaveTermsInput,
): Promise<WriteOutcomeOf<SavedTerms>> => {
  const snapshot = await workspace.snapshot();
  const topic = requireTopic(snapshot, input.topic);
  const path = glossaryPath(topic.dir);
  const updated = calendarDate(
    workspace.options.now(),
    snapshot.config.timezone,
  );
  const existing = snapshot.files.get(path);
  const current = existing === undefined ? undefined : readDocument(existing);
  const elsewhere = elsewhereOf(
    snapshot.parsed.model,
    input.topic,
    input.terms.map((term) => term.term),
  );
  if (existing !== undefined && current === undefined) {
    return blockedBy([unreadable(path)], {
      path,
      added: [],
      updated: [],
      unchanged: [],
      elsewhere,
    });
  }
  const merged =
    current === undefined
      ? undefined
      : withTerms(current, input.terms, updated);
  // A chat may name a term twice in one call; the first spelling is the one written.
  const distinct = input.terms.filter(
    (term, index, all) =>
      all.findIndex((other) => termKey(other.term) === termKey(term.term)) ===
      index,
  );
  const document =
    merged?.document ??
    glossaryDocument({
      title: `${topicTitle(topic.index.head, input.topic)}: ${GLOSSARY_TITLE_SUFFIX[topicLang(snapshot, input.topic)]}`,
      updated,
      terms: distinct,
    });
  const result: SavedTerms = {
    path,
    added: merged?.added ?? distinct.map((term) => term.term),
    updated: merged?.updated ?? [],
    unchanged: merged?.unchanged ?? [],
    elsewhere,
  };
  // Nothing new leaves the file as it is: rewriting it would only move its `updated` date.
  if (merged !== undefined && merged.document === current)
    return applyWrite(
      workspace,
      { basis: snapshot, files: new Map(), result },
      { dryRun: input.dryRun === true },
    );
  return applyWrite(
    workspace,
    {
      basis: snapshot,
      files: new Map([[path, writeDocument(document)]]),
      result,
    },
    { dryRun: input.dryRun === true },
  );
};

export interface RememberedTerm {
  readonly id: string;
  readonly paths: readonly string[];
}

/**
 * Turns a glossary term into a two-way card, term to definition and back, so the scheduler starts
 * teaching it. The card, its link in the topic's `## Cards` and its id in the term's row are one
 * transaction: a term never points at a card that was not written, nor a card lacks its term.
 */
export const rememberTerm = async (
  workspace: Workspace,
  input: RememberTermInput,
): Promise<WriteOutcomeOf<RememberedTerm>> => {
  const snapshot = await workspace.snapshot();
  const topic = requireTopic(snapshot, input.topic);
  const path = glossaryPath(topic.dir);
  const text = snapshot.files.get(path);
  const document = text === undefined ? undefined : readDocument(text);
  const rows = readGlossaryRows(
    document === undefined
      ? ""
      : (document.sections.find((section) => section.name === GLOSSARY_SECTION)
          ?.markdown ?? ""),
  );
  const term = rows.terms.find(
    (candidate) => termKey(candidate.term) === termKey(input.term),
  );
  if (document === undefined || term === undefined) {
    throw new LearnError(
      "term-not-found",
      `Term ${input.term} is not in ${path}`,
      { subject: input.term, file: path },
    );
  }
  if (term.card !== undefined) {
    throw new LearnError(
      "term-has-card",
      `Term ${term.term} already has card ${term.card}`,
      { subject: term.term, file: path },
    );
  }
  const title =
    snapshot.parsed.model.topics.find((other) => other.path === input.topic)
      ?.index.frontMatter.title ?? topicTitle(topic.index.head, input.topic);
  const { files, cards } = planNewCards(
    workspace,
    snapshot,
    topic,
    [
      {
        // A hand-written term has no length cap, a card title has one.
        title:
          term.term.length <= CARD_TITLE_MAX
            ? term.term
            : `${term.term.slice(0, CARD_TITLE_MAX - 1)}…`,
        type: "reversed",
        bloom: "remember",
        grading: "self",
        status: "active",
        question: `[${title}] ${term.term}`,
        answer: term.definition,
        sources: [
          { title: `Glossary: ${term.term}`, url: "../glossary.md#terms" },
        ],
      },
    ],
    input.origin,
  );
  const card = cards[0];
  if (card === undefined) throw new Error("planNewCards returned no card");
  const glossary = withTermCard(
    document,
    term.term,
    card.id,
    calendarDate(workspace.options.now(), snapshot.config.timezone),
  );
  if (glossary === undefined) throw new Error("the term vanished mid-write");
  files.set(path, writeDocument(glossary));
  return applyWrite(
    workspace,
    {
      basis: snapshot,
      files,
      incidental: [topic.indexPath, path],
      result: { id: card.id, paths: [card.path] },
    },
    { dryRun: input.dryRun === true },
  );
};
