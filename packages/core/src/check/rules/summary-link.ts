import type { Finding } from "../../finding.js";
import type { Card } from "../../model.js";
import { findSection } from "../../parse/sections.js";
import { linkUrls } from "../markdown-metrics.js";

// A card made from a glossary term is looked up in the glossary, which is the topic's reference for terms.
const LOOKUP_ANCHOR = /^\.\.\/(?:summary|glossary)\.md#.+/;

/**
 * A card is a recall cue for a part of the summary or for a glossary term; without the link the learner
 * has nowhere to look it up.
 */
export const checkSummaryLink = (card: Card): readonly Finding[] => {
  const sources = findSection(card.sections, "Sources");
  if (
    sources !== undefined &&
    linkUrls(sources.markdown).some((url) => LOOKUP_ANCHOR.test(url))
  ) {
    return [];
  }
  return [
    {
      ruleId: "summary-link",
      severity: "error",
      file: card.file,
      line: sources?.line ?? 1,
      params: {},
    },
  ];
};
