import type { z } from "zod";
import { compareFindings, type Finding } from "../finding.js";
import { contentHash } from "../hash.js";
import type {
  Card,
  CardText,
  ContentModel,
  Diagram,
  ParsedContent,
  Topic,
  TopicTranslation,
} from "../model.js";
import {
  cardFrontMatterSchema,
  glossaryFrontMatterSchema,
  materialsFrontMatterSchema,
  summaryFrontMatterSchema,
  topicIndexFrontMatterSchema,
  type CardType,
} from "../schema/front-matter.js";
import { parseDoc, sortedPaths, type ContentFiles } from "./doc.js";
import { parseGoals } from "./goals.js";
import { findSection, type Section } from "./sections.js";
import { secondLang, type StudyLang } from "../study/lang.js";
import { translatedSection, translatedSummaryFile } from "../template.js";
import { variantsFor } from "./variants.js";

const TOPIC_FILE =
  /^content\/([^/]+)\/([^/]+)\/(index|summary|materials|glossary)\.md$/;
const CARD_FILE = /^content\/([^/]+)\/([^/]+)\/cards\/[^/]+\.md$/;
const DIAGRAM_SOURCE = /^content\/.+\/diagrams\/[^/]+\.mmd$/;

export type { ContentFiles } from "./doc.js";

// An empty section is a heading someone meant to fill in, not a text to show or grade against.
const writtenSection = (
  sections: readonly Section[],
  name: string,
  lang: StudyLang,
): Section | undefined => {
  const section = findSection(sections, translatedSection(name, lang));
  return section === undefined || section.markdown === "" ? undefined : section;
};

const cardTranslation = async (
  sections: readonly Section[],
  type: CardType,
  lang: StudyLang | undefined,
): Promise<CardText | undefined> => {
  if (lang === undefined) return undefined;
  const question = writtenSection(sections, "Question", lang);
  const answer = writtenSection(sections, "Answer", lang);
  if (question === undefined || answer === undefined) return undefined;
  const rubric = writtenSection(sections, "Rubric", lang);
  const explanation = writtenSection(sections, "Explanation", lang);
  const primaryHas = (name: string): boolean =>
    (findSection(sections, name)?.markdown ?? "") !== "";
  if (
    primaryHas("Rubric") !== (rubric !== undefined) ||
    primaryHas("Explanation") !== (explanation !== undefined)
  )
    return undefined;
  // The primary question decides the variants. A second text without one of its gaps would have nothing to
  // hide for that variant, and the prompt would show the answer.
  const variants = (markdown: string): string =>
    variantsFor(type, markdown).join();
  if (
    variants(findSection(sections, "Question")?.markdown ?? "") !==
    variants(question.markdown)
  )
    return undefined;
  return {
    lang,
    question,
    answer,
    rubric,
    explanation,
    contentHash: await contentHash(question.markdown, answer.markdown),
  };
};

/**
 * Turns the content files into the typed model every later step works on: topics, cards with their
 * review items and content hash, diagrams, learning goals. A file that fails its schema stays out of the model and comes
 * back as a finding naming the file and the field, so one broken card never hides the rest.
 */
export const parseContent = async (
  files: ContentFiles,
): Promise<ParsedContent> => {
  const findings: Finding[] = [];
  const topics = new Map<string, Topic>();

  for (const file of sortedPaths(files, TOPIC_FILE)) {
    const [, domain = "", slug = "", kind] = TOPIC_FILE.exec(file) ?? [];
    if (kind !== "index") continue;
    const dir = `content/${domain}/${slug}`;
    const index = parseDoc(
      file,
      files.get(file) ?? "",
      topicIndexFrontMatterSchema,
    );
    if (!index.ok) {
      findings.push(index.finding);
      continue;
    }
    const companion = <FrontMatter>(
      name: string,
      schema: z.ZodType<FrontMatter>,
      required = true,
    ) => {
      const path = `${dir}/${name}`;
      const text = files.get(path);
      if (text === undefined) {
        if (!required) return undefined;
        findings.push({
          ruleId: "topic-file-missing",
          severity: "error",
          file,
          params: { name },
        });
        return undefined;
      }
      const doc = parseDoc(path, text, schema);
      if (doc.ok) return doc.doc;
      findings.push(doc.finding);
      return undefined;
    };
    const second = secondLang(index.doc.frontMatter.lang, domain);
    const translation = ((): TopicTranslation | undefined => {
      if (second === undefined) return undefined;
      const keyIdea = writtenSection(index.doc.sections, "Key idea", second);
      const summary = companion(
        translatedSummaryFile(second),
        summaryFrontMatterSchema,
        false,
      );
      return keyIdea === undefined && summary === undefined
        ? undefined
        : { lang: second, keyIdea, summary };
    })();
    topics.set(`${domain}/${slug}`, {
      path: `${domain}/${slug}`,
      domain,
      dir,
      index: index.doc,
      summary: companion("summary.md", summaryFrontMatterSchema),
      materials: companion("materials.md", materialsFrontMatterSchema),
      glossary: companion("glossary.md", glossaryFrontMatterSchema, false),
      translation,
    });
  }

  const cards: Card[] = [];
  for (const file of sortedPaths(files, CARD_FILE)) {
    const [, domain = "", slug = ""] = CARD_FILE.exec(file) ?? [];
    const topic = topics.get(`${domain}/${slug}`);
    if (topic === undefined) {
      findings.push({
        ruleId: "topic-missing",
        severity: "error",
        file,
        params: { topic: `${domain}/${slug}` },
      });
      continue;
    }
    const doc = parseDoc(file, files.get(file) ?? "", cardFrontMatterSchema);
    if (!doc.ok) {
      findings.push(doc.finding);
      continue;
    }
    const { frontMatter, sections, title } = doc.doc;
    const question = findSection(sections, "Question");
    const answer = findSection(sections, "Answer");
    if (question === undefined || answer === undefined) {
      // Pointing at the heading the missing section would stand before lets an editor put the cursor
      // where the section belongs.
      const anchor =
        question === undefined
          ? sections[0]
          : (sections[sections.indexOf(question) + 1] ?? question);
      findings.push({
        ruleId: "section-missing",
        severity: "error",
        file,
        ...(anchor === undefined ? {} : { line: anchor.line }),
        params: { section: question === undefined ? "Question" : "Answer" },
      });
      continue;
    }
    const variants = variantsFor(frontMatter.type, question.markdown);
    const lang = frontMatter.lang ?? topic.index.frontMatter.lang;
    cards.push({
      file,
      id: frontMatter.id,
      topic: topic.path,
      domain,
      frontMatter,
      lang,
      title,
      sections,
      question,
      answer,
      variants,
      items: variants.map((variant) => `${frontMatter.id}:${variant}`),
      contentHash: await contentHash(question.markdown, answer.markdown),
      translation: await cardTranslation(
        sections,
        frontMatter.type,
        secondLang(lang, domain),
      ),
    });
  }

  const diagrams: Diagram[] = sortedPaths(files, DIAGRAM_SOURCE).map(
    (source) => {
      const svg = source.replace(/\.mmd$/, ".svg");
      return {
        source,
        sourceText: files.get(source) ?? "",
        svg,
        svgText: files.get(svg),
      };
    },
  );

  const parsedGoals = parseGoals(files);
  findings.push(...parsedGoals.findings);

  const model: ContentModel = {
    topics: [...topics.values()],
    cards,
    diagrams,
    goals: parsedGoals.goals,
  };
  return { model, findings: findings.sort(compareFindings) };
};
