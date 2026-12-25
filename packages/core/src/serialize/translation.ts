import type { CardTranslationPatch } from "../schema/mcp/content.js";
import { STUDY_LANGS, type StudyLang } from "../study/lang.js";
import {
  CARD_SECTIONS,
  INDEX_SECTIONS,
  TRANSLATED_CARD_SECTIONS,
  translatedSection,
} from "../template.js";
import {
  sectionMarkdown,
  withSection,
  type ContentDocument,
} from "./document.js";
import { listMarkdown } from "./inline.js";

/**
 * Every section a card file may have, in order: the primary text as a whole, then the second one, so each
 * reads as one text in an editor.
 */
export const CARD_FILE_SECTIONS: readonly string[] = [
  ...CARD_SECTIONS,
  ...STUDY_LANGS.flatMap((lang) =>
    TRANSLATED_CARD_SECTIONS.map((name) => translatedSection(name, lang)),
  ),
];

const TRANSLATED_NAMES: ReadonlySet<string> = new Set(
  CARD_FILE_SECTIONS.slice(CARD_SECTIONS.length),
);

const INDEX_FILE_SECTIONS: readonly string[] = INDEX_SECTIONS.flatMap((name) =>
  name === "Key idea"
    ? [name, ...STUDY_LANGS.map((lang) => translatedSection(name, lang))]
    : [name],
);

/** A second text in any language, as one string to compare; empty when the card has none. */
export const translationText = (document: ContentDocument): string =>
  document.sections
    .filter((section) => TRANSLATED_NAMES.has(section.name))
    .map((section) => `## ${section.name}\n\n${section.markdown}`)
    .join("\n\n");

/** The card with its primary text only. */
export const withoutTranslation = (
  document: ContentDocument,
): ContentDocument => ({
  ...document,
  sections: document.sections.filter(
    (section) => !TRANSLATED_NAMES.has(section.name),
  ),
});

type Parts = Omit<CardTranslationPatch, "lang">;

/**
 * The card with the given parts of its second text written and every other part kept. An empty rubric
 * removes the section, as it does for the primary text.
 */
export const withTranslation = (
  document: ContentDocument,
  lang: StudyLang,
  { question, answer, rubric, explanation }: Parts,
): ContentDocument => {
  let result = document;
  const parts = [
    ["Question", question],
    ["Answer", answer],
    ["Rubric", rubric === undefined ? undefined : listMarkdown(rubric)],
    ["Explanation", explanation],
  ] as const;
  for (const [part, markdown] of parts) {
    if (markdown === undefined) continue;
    const name = translatedSection(part, lang);
    result =
      markdown.trim() === ""
        ? {
            ...result,
            sections: result.sections.filter(
              (section) => section.name !== name,
            ),
          }
        : withSection(result, name, markdown, CARD_FILE_SECTIONS);
  }
  return result;
};

/**
 * The first part a new second text lacks although the card cannot do without it: the question and the
 * answer always, the rubric and the explanation when the primary text has them. `undefined` when the text
 * is whole.
 */
export const missingTranslationPart = (
  document: ContentDocument,
  { question, answer, rubric, explanation }: Parts,
): "question" | "answer" | "rubric" | "explanation" | undefined => {
  const primaryHas = (name: string): boolean =>
    (sectionMarkdown(document, name) ?? "") !== "";
  if (question === undefined) return "question";
  if (answer === undefined) return "answer";
  if (primaryHas("Rubric") && (rubric ?? []).length === 0) return "rubric";
  if (primaryHas("Explanation") && explanation === undefined)
    return "explanation";
  return undefined;
};

/** The topic's passport with its key idea in the second language, right after the primary one. */
export const withTranslatedKeyIdea = (
  document: ContentDocument,
  lang: StudyLang,
  keyIdea: string,
): ContentDocument =>
  withSection(
    document,
    translatedSection("Key idea", lang),
    keyIdea,
    INDEX_FILE_SECTIONS,
  );
