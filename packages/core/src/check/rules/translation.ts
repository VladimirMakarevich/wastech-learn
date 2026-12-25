import type { Finding, FindingParams, RuleId } from "../../finding.js";
import type { Card, ContentModel, Topic } from "../../model.js";
import type { ContentFiles } from "../../parse/doc.js";
import { findSection, type Section } from "../../parse/sections.js";
import { isClozeType, variantsFor } from "../../parse/variants.js";
import { secondLang, type StudyLang } from "../../study/lang.js";
import {
  OPEN_QUESTIONS_SECTION,
  TRANSLATED_CARD_SECTIONS,
  translatedSection,
} from "../../template.js";
import { RUBRIC_REQUIRED_MARK } from "../limits.js";
import { listItemText, topLevelListItems } from "../markdown-metrics.js";

const error = (
  ruleId: RuleId,
  file: string,
  line: number,
  params: FindingParams,
): Finding => ({ ruleId, severity: "error", file, line, params });

// The suffix is glued to the end of the name. An `@` anywhere else is the author's text: `@Input` is an
// ordinary word in a heading about Angular.
const SUFFIXED = /^(.*\S)@(\S*)$/;

/**
 * Sections with a language suffix that nothing would ever show: a misspelled name, a section that is
 * shared by both texts, or a language the text has no pair in. Without a finding the author would believe
 * the translation is there.
 */
const straySections = (
  file: string,
  sections: readonly Section[],
  allowed: readonly string[],
  second: StudyLang | undefined,
): readonly Finding[] =>
  sections.flatMap((section) => {
    const [, name, lang = ""] = SUFFIXED.exec(section.name) ?? [];
    if (name === undefined) return [];
    if (!allowed.includes(name))
      return [
        error("translation-section", file, section.line, {
          section: section.name,
        }),
      ];
    return lang === second
      ? []
      : [error("translation-lang", file, section.line, { lang })];
  });

const requiredMarks = (rubric: Section): readonly boolean[] =>
  topLevelListItems(rubric.markdown).map((item) =>
    listItemText(item).startsWith(RUBRIC_REQUIRED_MARK),
  );

/**
 * Both texts of a card ask the same thing and share one progress, so what the learner is graded on - the
 * gaps, the rubric points, the parts of the card - has to match between them.
 */
export const checkCardTranslation = (card: Card): readonly Finding[] => {
  const { file, sections } = card;
  const second = secondLang(card.lang, card.domain);
  const findings = [
    ...straySections(file, sections, TRANSLATED_CARD_SECTIONS, second),
  ];
  if (second === undefined) return findings;
  const written = (name: string): Section | undefined => {
    const section = findSection(sections, name);
    return section === undefined || section.markdown === ""
      ? undefined
      : section;
  };
  const headings = TRANSLATED_CARD_SECTIONS.flatMap(
    (name) => findSection(sections, translatedSection(name, second)) ?? [],
  );
  const [first] = headings;
  if (first === undefined) return findings;
  for (const name of TRANSLATED_CARD_SECTIONS) {
    const translated = written(translatedSection(name, second));
    // Without its question and answer a second text is not a text at all; the other two sections only
    // have to follow the primary ones.
    const expected =
      name === "Question" || name === "Answer" || written(name) !== undefined;
    if (expected === (translated !== undefined)) continue;
    findings.push(
      error("translation-incomplete", file, (translated ?? first).line, {
        section: expected ? translatedSection(name, second) : name,
      }),
    );
  }
  const question = written(translatedSection("Question", second));
  if (question !== undefined && isClozeType(card.frontMatter.type)) {
    const actual = variantsFor(card.frontMatter.type, question.markdown);
    if (actual.join() !== card.variants.join())
      findings.push(
        error("translation-cloze", file, question.line, {
          expected: card.variants.join(", "),
        }),
      );
  }
  const primaryRubric = written("Rubric");
  const rubric = written(translatedSection("Rubric", second));
  if (
    primaryRubric !== undefined &&
    rubric !== undefined &&
    requiredMarks(primaryRubric).join() !== requiredMarks(rubric).join()
  )
    findings.push(error("translation-rubric", file, rubric.line, {}));
  return findings;
};

const TRANSLATED_SUMMARY = /^content\/([^/]+\/[^/]+)\/summary\.([^/]+)\.md$/;

const checkTopicSections = (topic: Topic): readonly Finding[] => {
  const second = secondLang(topic.index.frontMatter.lang, topic.domain);
  const translated = topic.translation?.summary;
  return [
    ...straySections(
      topic.index.file,
      topic.index.sections,
      ["Key idea"],
      second,
    ),
    ...[topic.summary, translated, topic.materials, topic.glossary].flatMap(
      (doc) =>
        doc === undefined
          ? []
          : straySections(doc.file, doc.sections, [], second),
    ),
    // The questions are the owner's notes to themselves, kept once: a copy here would never be shown.
    ...(translated?.sections ?? [])
      .filter((section) => section.name === OPEN_QUESTIONS_SECTION)
      .map((section) =>
        error("translation-section", translated?.file ?? "", section.line, {
          section: section.name,
        }),
      ),
  ];
};

/** The same for the topics, plus summaries in a language their topic has no pair in. */
export const checkTopicTranslations = (
  topics: readonly Topic[],
  files: ContentFiles,
): readonly Finding[] => {
  const byPath = new Map(topics.map((topic) => [topic.path, topic]));
  return [
    ...topics.flatMap(checkTopicSections),
    ...[...files.keys()].flatMap((file) => {
      const [, path = "", lang = ""] = TRANSLATED_SUMMARY.exec(file) ?? [];
      const topic = byPath.get(path);
      return topic === undefined ||
        secondLang(topic.index.frontMatter.lang, topic.domain) === lang
        ? []
        : [error("translation-lang", file, 1, { lang })];
    }),
  ];
};

/** What a topic still has in one language only. */
export interface TopicWithoutSecondLang {
  readonly topic: string;
  readonly parts: readonly ("key idea" | "summary")[];
  /** Ids of its active cards without a complete second text, sorted. */
  readonly cards: readonly string[];
}

const missingParts = (topic: Topic): TopicWithoutSecondLang["parts"] => {
  if (secondLang(topic.index.frontMatter.lang, topic.domain) === undefined)
    return [];
  const { translation } = topic;
  const written = (section: Section): boolean => section.markdown !== "";
  const second = new Set(
    translation?.summary?.sections.filter(written).map(({ name }) => name),
  );
  const keyIdea = findSection(topic.index.sections, "Key idea");
  // A summary counts as translated only with every section the primary one has: a file whose sections are
  // still empty is a place for the translation, not the translation.
  const summaryMissing = (topic.summary?.sections ?? []).some(
    (section) =>
      written(section) &&
      section.name !== OPEN_QUESTIONS_SECTION &&
      !second.has(section.name),
  );
  return [
    ...(keyIdea !== undefined &&
    written(keyIdea) &&
    translation?.keyIdea === undefined
      ? (["key idea"] as const)
      : []),
    ...(summaryMissing ? (["summary"] as const) : []),
  ];
};

/**
 * Topics outside the archive that are not fully in two languages. A list, not findings: one language is a
 * valid state, and dozens of warnings about it would hide the ones that matter.
 */
export const withoutSecondLang = (
  model: ContentModel,
): readonly TopicWithoutSecondLang[] =>
  model.topics
    .filter((topic) => topic.index.frontMatter.status !== "archived")
    .map((topic) => ({
      topic: topic.path,
      parts: missingParts(topic),
      cards: model.cards
        .filter(
          (card) =>
            card.topic === topic.path &&
            card.frontMatter.status === "active" &&
            card.translation === undefined &&
            secondLang(card.lang, card.domain) !== undefined,
        )
        .map((card) => card.id)
        .sort(),
    }))
    .filter(({ parts, cards }) => parts.length > 0 || cards.length > 0);
