import type { Finding } from "../../finding.js";
import type { Card } from "../../model.js";
import type { Section } from "../../parse/sections.js";
import {
  clozeClosure,
  clozeGapCounts,
  isClozeType,
} from "../../parse/variants.js";
import { cardTexts } from "../../study/card-text.js";
import { CLOZE_VARIANTS_LIMIT } from "../limits.js";

const checkGaps = (file: string, question: Section): readonly Finding[] => {
  const counts = clozeGapCounts(question.markdown);
  const findings: Finding[] = [];
  if (counts.size === 0 || counts.size > CLOZE_VARIANTS_LIMIT) {
    findings.push({
      ruleId: "cloze-variants",
      severity: "error",
      file,
      line: question.line,
      params: { count: counts.size, limit: CLOZE_VARIANTS_LIMIT },
    });
  }
  // An unclosed gap still counts as a variant, but nothing can hide it: the prompt would show its answer.
  const { opened, closed } = clozeClosure(question.markdown);
  if (opened > closed) {
    findings.push({
      ruleId: "cloze-unclosed",
      severity: "error",
      file,
      line: question.line,
      params: { count: opened - closed },
    });
  }
  for (const [number, gaps] of [...counts].sort(([a], [b]) => a - b)) {
    if (gaps === 1) continue;
    findings.push({
      ruleId: "cloze-gaps",
      severity: "error",
      file,
      line: question.line,
      params: { variant: `c${String(number)}`, count: gaps },
    });
  }
  return findings;
};

/** One gap per variant, few variants per card: each variant must test exactly one thing. */
export const checkCloze = (card: Card): readonly Finding[] =>
  isClozeType(card.frontMatter.type)
    ? cardTexts(card).flatMap(({ question }) => checkGaps(card.file, question))
    : [];
