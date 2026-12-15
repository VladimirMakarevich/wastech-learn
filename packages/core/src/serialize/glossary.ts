import { CARD_ID_PATTERN } from "../schema/common.js";
import { foldDiacritics } from "../search/load.js";
import { GLOSSARY_SECTION, TERM_KINDS, type TermKind } from "../template.js";
import {
  frontMatterText,
  sectionMarkdown,
  withFrontMatterValue,
  withSection,
  type ContentDocument,
} from "./document.js";
import {
  LINK_PATTERN,
  linkParts,
  oneLine,
  tableCell,
  tableCells,
} from "./inline.js";

const HEADER = "| Term | Kind | Definition | Card |\n| --- | --- | --- | --- |";

const TABLE_ROW = /^\s*\|/;
const SEPARATOR_ROW = /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/;

/** A term as tools write it: what a chat proposes and the learner confirms. */
export interface TermInput {
  readonly term: string;
  readonly kind: TermKind;
  readonly definition: string;
}

export interface GlossaryTerm extends TermInput {
  /** Id of the topic card that teaches the term, when the learner chose to remember it. */
  readonly card: string | undefined;
  /** 1-based file line of the row. */
  readonly line: number;
}

/** Why a row is not a term: the cell that is empty or unknown. */
export type InvalidTermReason = "term" | "kind" | "definition" | "card";

export interface InvalidTermRow {
  readonly line: number;
  readonly reason: InvalidTermReason;
}

export interface GlossaryRows {
  readonly terms: readonly GlossaryTerm[];
  readonly invalid: readonly InvalidTermRow[];
}

/**
 * What makes two terms the same: case and diacritics do not, so `Backpressure` and `backpressure` are one
 * term and a retried chat never adds a near twin.
 */
export const termKey = (term: string): string => foldDiacritics(oneLine(term));

const isKind = (value: string): value is TermKind =>
  (TERM_KINDS as readonly string[]).includes(value);

/** The id a `Card` cell links to, `undefined` for an empty cell, `null` for anything else. */
const cardOf = (cell: string): string | undefined | null => {
  if (cell === "") return undefined;
  const link = LINK_PATTERN.exec(cell);
  if (link === null) return null;
  const match = /^cards\/([^/]+)\.md$/.exec(linkParts(link).url);
  const id = match?.[1];
  return id !== undefined && CARD_ID_PATTERN.test(id) ? id : null;
};

const cardCell = (card: string): string => `[${card}](cards/${card}.md)`;

const row = (term: TermInput, card: string | undefined): string =>
  `| ${tableCell(term.term)} | ${term.kind} | ${tableCell(term.definition)} |${card === undefined ? "" : ` ${cardCell(card)}`} |`;

/**
 * The rows of a `## Terms` table: the first table row is the header, separator rows are skipped. Unlike a
 * materials table, a row this reader does not understand comes back as invalid with its line: a term the
 * learner wrote must never vanish from the app without a word.
 */
export const readGlossaryRows = (
  markdown: string,
  contentLine = 1,
): GlossaryRows => {
  const terms: GlossaryTerm[] = [];
  const invalid: InvalidTermRow[] = [];
  let header = true;
  markdown.split("\n").forEach((text, index) => {
    if (!TABLE_ROW.test(text) || SEPARATOR_ROW.test(text)) return;
    if (header) {
      header = false;
      return;
    }
    const line = contentLine + index;
    const [term = "", kind = "", definition = "", card = ""] = tableCells(text);
    const cardId = cardOf(card);
    const reason: InvalidTermReason | undefined =
      term === ""
        ? "term"
        : !isKind(kind)
          ? "kind"
          : definition === ""
            ? "definition"
            : cardId === null
              ? "card"
              : undefined;
    if (reason !== undefined) {
      invalid.push({ line, reason });
      return;
    }
    if (!isKind(kind) || cardId === null) return;
    terms.push({ term, kind, definition, card: cardId, line });
  });
  return { terms, invalid };
};

export interface GlossaryInput {
  readonly title: string;
  readonly updated: string;
  readonly terms: readonly TermInput[];
}

/** A topic's `glossary.md` with the given terms in order. */
export const glossaryDocument = (input: GlossaryInput): ContentDocument => ({
  frontMatter: frontMatterText([["updated", input.updated]]),
  head: `# ${oneLine(input.title)}`,
  sections: [
    {
      heading: `## ${GLOSSARY_SECTION}`,
      name: GLOSSARY_SECTION,
      markdown: [
        HEADER,
        ...input.terms.map((term) => row(term, undefined)),
      ].join("\n"),
    },
  ],
});

export interface MergedGlossary {
  readonly document: ContentDocument;
  /** Terms as the input spelled them, in input order. */
  readonly added: readonly string[];
  readonly updated: readonly string[];
  readonly unchanged: readonly string[];
}

const sameTerm = (a: TermInput, b: TermInput): boolean =>
  oneLine(a.term) === oneLine(b.term) &&
  a.kind === b.kind &&
  oneLine(a.definition) === oneLine(b.definition);

/**
 * The glossary with the input merged in. A new term goes to the end, so the file keeps the order in which
 * the learner met the terms; a known term gets the new spelling, kind and definition in its own row and
 * keeps its card. A row the reader does not understand is left as written.
 */
export const withTerms = (
  document: ContentDocument,
  input: readonly TermInput[],
  updated: string,
): MergedGlossary => {
  const current = sectionMarkdown(document, GLOSSARY_SECTION) ?? "";
  const lines = current.split("\n");
  const known = new Map(
    readGlossaryRows(current).terms.map((term) => [termKey(term.term), term]),
  );
  const added: string[] = [];
  const changed: string[] = [];
  const unchanged: string[] = [];
  const fresh: string[] = [];
  const seen = new Set<string>();
  for (const term of input) {
    const key = termKey(term.term);
    if (seen.has(key)) continue;
    seen.add(key);
    const existing = known.get(key);
    if (existing === undefined) {
      added.push(term.term);
      fresh.push(row(term, undefined));
    } else if (sameTerm(existing, term)) {
      unchanged.push(term.term);
    } else {
      changed.push(term.term);
      lines[existing.line - 1] = row(term, existing.card);
    }
  }
  if (added.length === 0 && changed.length === 0)
    return { document, added, updated: changed, unchanged };
  const lastRow = lines.findLastIndex((line) => TABLE_ROW.test(line));
  const markdown =
    lastRow !== -1
      ? [
          ...lines.slice(0, lastRow + 1),
          ...fresh,
          ...lines.slice(lastRow + 1),
        ].join("\n")
      : [current.trim(), [HEADER, ...fresh].join("\n")]
          .filter((part) => part !== "")
          .join("\n\n");
  return {
    document: withSection(
      withFrontMatterValue(document, "updated", updated),
      GLOSSARY_SECTION,
      markdown,
      [GLOSSARY_SECTION],
    ),
    added,
    updated: changed,
    unchanged,
  };
};

/** The glossary with a card linked from the term's row; `undefined` when the table has no such term. */
export const withTermCard = (
  document: ContentDocument,
  term: string,
  card: string,
  updated: string,
): ContentDocument | undefined => {
  const current = sectionMarkdown(document, GLOSSARY_SECTION) ?? "";
  const found = readGlossaryRows(current).terms.find(
    (candidate) => termKey(candidate.term) === termKey(term),
  );
  if (found === undefined) return undefined;
  const lines = current.split("\n");
  lines[found.line - 1] = row(found, card);
  return withSection(
    withFrontMatterValue(document, "updated", updated),
    GLOSSARY_SECTION,
    lines.join("\n"),
    [GLOSSARY_SECTION],
  );
};

/**
 * The glossary with every term that links card `from` pointing at `to` instead, or at no card when `to` is
 * `undefined`: a deleted card leaves its term unlinked, a successor takes over its term. `undefined` when
 * no term links the card, so the file is left as it is.
 */
export const withTermCardMoved = (
  document: ContentDocument,
  from: string,
  to: string | undefined,
  updated: string,
): ContentDocument | undefined => {
  const current = sectionMarkdown(document, GLOSSARY_SECTION) ?? "";
  const linked = readGlossaryRows(current).terms.filter(
    (term) => term.card === from,
  );
  if (linked.length === 0) return undefined;
  const lines = current.split("\n");
  for (const term of linked) lines[term.line - 1] = row(term, to);
  return withSection(
    withFrontMatterValue(document, "updated", updated),
    GLOSSARY_SECTION,
    lines.join("\n"),
    [GLOSSARY_SECTION],
  );
};
