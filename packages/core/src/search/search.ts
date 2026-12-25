import MiniSearch from "minisearch";
import type { ContentModel, Topic } from "../model.js";
import { findSection } from "../parse/sections.js";
import { readGlossaryRows } from "../serialize/glossary.js";
import { cardTexts } from "../study/card-text.js";
import { GLOSSARY_SECTION } from "../template.js";
import { oneLine } from "../serialize/inline.js";
import {
  INDEX_OPTIONS,
  foldDiacritics,
  wrap,
  type ContentSearchIndex,
  type IndexedDoc,
} from "./load.js";

export { foldDiacritics, loadSearchIndex } from "./load.js";
export type {
  ContentSearchIndex,
  SearchFilters,
  SearchHit,
  SearchHitKind,
} from "./load.js";

const SNIPPET_CHARS = 120;

const snippetOf = (markdown: string): string => {
  const line = oneLine(markdown);
  return line.length <= SNIPPET_CHARS
    ? line
    : `${line.slice(0, SNIPPET_CHARS - 1)}…`;
};

const documentsOf = (model: ContentModel): readonly IndexedDoc[] => {
  const topics = model.topics.map((topic): IndexedDoc => {
    const keyIdea =
      findSection(topic.index.sections, "Key idea")?.markdown ?? "";
    const summaryText = (doc: Topic["summary"]): string =>
      doc?.sections.map((section) => section.markdown).join("\n") ?? "";
    const { translation } = topic;
    // The second title goes into the body: a hit is shown under the primary one.
    const second =
      translation === undefined
        ? ""
        : `\n${[
            translation.summary?.title ?? "",
            translation.keyIdea?.markdown ?? "",
            summaryText(translation.summary),
          ].join("\n")}`;
    const { title, tags = [], status } = topic.index.frontMatter;
    const body = `${keyIdea}\n${summaryText(topic.summary)}${second}`;
    return {
      key: `topic:${topic.path}`,
      kind: "topic",
      ref: topic.path,
      title,
      question: "",
      answer: "",
      body,
      tags: tags.join(" "),
      folded: foldDiacritics(`${title}\n${body}\n${tags.join(" ")}`),
      file: topic.index.file,
      topic: topic.path,
      domain: topic.domain,
      type: undefined,
      status,
      snippet: snippetOf(keyIdea),
    };
  });
  const cards = model.cards.map((card): IndexedDoc => {
    const title = card.title ?? card.id;
    const tags = (card.frontMatter.tags ?? []).join(" ");
    // Both texts in one document: a card found by a word of either language is still one hit.
    const texts = cardTexts(card);
    const question = texts.map((text) => text.question.markdown).join("\n");
    const answer = texts.map((text) => text.answer.markdown).join("\n");
    return {
      // Keyed by file, not id: two files sharing an id are a `check` error, and must not take search down.
      key: `card:${card.file}`,
      kind: "card",
      ref: card.id,
      title,
      question,
      answer,
      body: "",
      tags,
      folded: foldDiacritics(`${title}\n${question}\n${answer}\n${tags}`),
      file: card.file,
      topic: card.topic,
      domain: card.domain,
      type: card.frontMatter.type,
      status: card.frontMatter.status,
      snippet: snippetOf(card.question.markdown),
    };
  });
  const terms = model.topics.flatMap((topic): IndexedDoc[] => {
    const glossary = topic.glossary;
    if (glossary === undefined) return [];
    const section = findSection(glossary.sections, GLOSSARY_SECTION);
    return readGlossaryRows(section?.markdown ?? "").terms.map((term) => ({
      // Keyed by row: a term listed twice is a `check` error and must not take search down.
      key: `term:${glossary.file}#${String(term.line)}`,
      kind: "term",
      ref: term.term,
      title: term.term,
      question: "",
      answer: "",
      body: term.definition,
      tags: "",
      folded: foldDiacritics(`${term.term}\n${term.definition}`),
      file: glossary.file,
      topic: topic.path,
      domain: topic.domain,
      type: undefined,
      status: topic.index.frontMatter.status,
      snippet: snippetOf(term.definition),
    }));
  });
  return [...topics, ...cards, ...terms];
};

/**
 * Builds the lexical index of topics (title, key idea, summary), cards (title, question, answer, tags)
 * and glossary terms (term, definition). Pure over the model, so the MCP server's duplicate check and the app's search box rank the same
 * content the same way. A query is matched as typed and with diacritics folded; prefixes match so a word
 * typed half-way already finds its card.
 */
export const buildSearchIndex = (model: ContentModel): ContentSearchIndex => {
  const index = new MiniSearch<IndexedDoc>(INDEX_OPTIONS);
  index.addAll([...documentsOf(model)]);
  return wrap(index);
};
