import type { Finding } from "../../finding.js";
import type { Card, Topic } from "../../model.js";
import { findSection } from "../../parse/sections.js";
import {
  readGlossaryRows,
  termKey,
  type InvalidTermReason,
} from "../../serialize/glossary.js";
import { GLOSSARY_SECTION } from "../../template.js";
import { TERM_DEFINITION_WORDS } from "../limits.js";
import { countWords } from "../markdown-metrics.js";

const CELL: Readonly<Record<InvalidTermReason, string>> = {
  term: "Term",
  kind: "Kind",
  definition: "Definition",
  card: "Card",
};

const checkTopic = (
  topic: Topic,
  cardsByTopic: ReadonlyMap<string, ReadonlySet<string>>,
): Finding[] => {
  const glossary = topic.glossary;
  if (glossary === undefined) return [];
  const section = findSection(glossary.sections, GLOSSARY_SECTION);
  if (section === undefined) return [];
  const file = glossary.file;
  const { terms, invalid } = readGlossaryRows(
    section.markdown,
    section.contentLine,
  );
  const findings: Finding[] = invalid.map(({ line, reason }) => ({
    ruleId: "term-row-invalid",
    severity: "error",
    file,
    line,
    params: { cell: CELL[reason] },
  }));
  const first = new Map<string, number>();
  const cards = cardsByTopic.get(topic.path) ?? new Set<string>();
  for (const term of terms) {
    const key = termKey(term.term);
    const earlier = first.get(key);
    if (earlier === undefined) first.set(key, term.line);
    else
      findings.push({
        ruleId: "term-duplicate",
        severity: "error",
        file,
        line: term.line,
        params: { line: earlier },
      });
    if (term.card !== undefined && !cards.has(term.card))
      findings.push({
        ruleId: "term-card-unknown",
        severity: "error",
        file,
        line: term.line,
        params: { id: term.card },
      });
    const count = countWords(term.definition);
    if (count > TERM_DEFINITION_WORDS)
      findings.push({
        ruleId: "term-definition-long",
        severity: "warning",
        file,
        line: term.line,
        params: { count, limit: TERM_DEFINITION_WORDS },
      });
  }
  return findings;
};

/**
 * A glossary is read by the app and the chat, so a row they cannot read, a term listed twice or a link to
 * a card outside the topic would silently show something else than the file says.
 */
export const checkGlossaries = (
  topics: readonly Topic[],
  cards: readonly Card[],
): readonly Finding[] => {
  const cardsByTopic = new Map<string, Set<string>>();
  for (const card of cards) {
    const ids = cardsByTopic.get(card.topic) ?? new Set<string>();
    ids.add(card.id);
    cardsByTopic.set(card.topic, ids);
  }
  return topics.flatMap((topic) => checkTopic(topic, cardsByTopic));
};
