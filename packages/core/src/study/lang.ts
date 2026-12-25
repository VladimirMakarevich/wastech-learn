import type { ContentLang } from "../schema/common.js";
import { isLanguageDomain } from "../template.js";

/**
 * The two languages a technical topic is kept in. A fixed pair rather than a setting: Polish is a subject
 * here, not a language to read architecture in, and a third language would be a new decision about the
 * format, not a value to add.
 */
export const STUDY_LANGS = ["ru", "en"] as const;
export type StudyLang = (typeof STUDY_LANGS)[number];

/**
 * The language a text may have its second version in, or `undefined` when it has none: in a language
 * domain the language is what is being learned, so a translation there would be the answer.
 */
export const secondLang = (
  lang: ContentLang,
  domain: string,
): StudyLang | undefined => {
  if (isLanguageDomain(domain)) return undefined;
  if (lang === "ru") return "en";
  return lang === "en" ? "ru" : undefined;
};

/** What may ask for a language, strongest first; a missing one simply does not vote. */
export interface LangWishes {
  /** Switched on this very card. */
  readonly onCard?: ContentLang | undefined;
  /** The language the goal being studied is for. */
  readonly goal?: ContentLang | undefined;
  /** The last language chosen in this browser. */
  readonly remembered?: ContentLang | undefined;
}

/**
 * The language to show a text in: the strongest wish the text exists in, otherwise its own. `primary` is
 * separate from the other languages because it always exists, so there is always something to show. One
 * function for the app and the quiz, or the same goal would be asked in different languages.
 */
export const shownLang = (
  primary: ContentLang,
  second: ContentLang | undefined,
  wishes: LangWishes,
): ContentLang =>
  [wishes.onCard, wishes.goal, wishes.remembered].find(
    (lang) => lang !== undefined && (lang === primary || lang === second),
  ) ?? primary;
