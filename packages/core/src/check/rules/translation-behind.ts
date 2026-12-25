import type { Finding } from "../../finding.js";
import type { ContentModel } from "../../model.js";
import type { ContentFiles } from "../../parse/doc.js";
import { findSection, type Section } from "../../parse/sections.js";
import type { ContentLang } from "../../schema/common.js";
import {
  OPEN_QUESTIONS_SECTION,
  TRANSLATED_CARD_SECTIONS,
  translatedSection,
} from "../../template.js";
import { earlierDocument } from "../baseline.js";

/** The committed state the working files are compared with. */
export interface CommittedState {
  /** Committed text of the files that differ from the last commit. */
  readonly baseline: ReadonlyMap<string, string>;
  /** Files the last commit does not have. A file in neither is as it was committed. */
  readonly added: ReadonlySet<string>;
}

/** One language's side of a pair, now and in the last commit. */
interface Side {
  readonly lang: ContentLang;
  readonly file: string;
  readonly now: readonly Section[];
  readonly before: readonly Section[] | undefined;
  /** Names of the sections that make up this side. */
  readonly names: readonly string[];
}

const textOf = (
  sections: readonly Section[],
  names: readonly string[],
): string =>
  names
    .map((name) => findSection(sections, name)?.markdown ?? "")
    .join("\n\n")
    .replaceAll("\r\n", "\n")
    .trim();

/**
 * One finding when both sides were committed, both are still here, and only one changed. It sits on the
 * side that changed: that is the file being edited, and the answer to an edit shows only its own findings.
 */
const behind = (a: Side, b: Side): readonly Finding[] => {
  const state = [a, b].map((side) => ({
    side,
    now: textOf(side.now, side.names),
    before: side.before === undefined ? "" : textOf(side.before, side.names),
  }));
  if (state.some(({ now, before }) => now === "" || before === "")) return [];
  const changed = state.filter(({ now, before }) => now !== before);
  const [only] = changed;
  if (only === undefined || changed.length === 2) return [];
  const { side } = only;
  const line = side.names
    .map((name) => {
      const now = findSection(side.now, name);
      const before = findSection(side.before ?? [], name);
      return now?.markdown === before?.markdown ? undefined : now?.line;
    })
    .find((found) => found !== undefined);
  return [
    {
      ruleId: "translation-behind",
      severity: "warning",
      file: side.file,
      ...(line === undefined ? {} : { line }),
      params: { changed: side.lang, behind: side === a ? b.lang : a.lang },
    },
  ];
};

/**
 * Text changed in one language since the last commit while its pair stayed. A typo fix in one language is
 * fine, so this only reminds, and only until the commit: that is when the author still knows whether the
 * meaning moved.
 */
export const checkTranslationBehind = (
  model: ContentModel,
  files: ContentFiles,
  { baseline, added }: CommittedState,
): readonly Finding[] => {
  const committed = (file: string): readonly Section[] | undefined => {
    if (added.has(file)) return undefined;
    const text = baseline.get(file) ?? files.get(file);
    return text === undefined ? undefined : earlierDocument(text)?.sections;
  };
  const cards = model.cards.flatMap((card) => {
    const { translation, file, lang } = card;
    // Only a changed file has something to compare, and skipping the rest keeps a check of the whole
    // repository from parsing every card twice.
    if (translation === undefined || !baseline.has(file)) return [];
    const before = committed(file);
    const side = (of: ContentLang, names: readonly string[]): Side => ({
      lang: of,
      file,
      now: card.sections,
      before,
      names,
    });
    return behind(
      side(lang, TRANSLATED_CARD_SECTIONS),
      side(
        translation.lang,
        TRANSLATED_CARD_SECTIONS.map((name) =>
          translatedSection(name, translation.lang),
        ),
      ),
    );
  });
  const topics = model.topics.flatMap(({ index, summary, translation }) => {
    if (translation === undefined) return [];
    const { lang } = index.frontMatter;
    const indexBefore = committed(index.file);
    const keyIdea = (of: ContentLang, name: string): Side => ({
      lang: of,
      file: index.file,
      now: index.sections,
      before: indexBefore,
      names: [name],
    });
    const keyIdeas = behind(
      keyIdea(lang, "Key idea"),
      keyIdea(
        translation.lang,
        translatedSection("Key idea", translation.lang),
      ),
    );
    const second = translation.summary;
    if (
      summary === undefined ||
      second === undefined ||
      !(baseline.has(summary.file) || baseline.has(second.file))
    )
      return keyIdeas;
    const before = committed(summary.file);
    const secondBefore = committed(second.file);
    return [
      ...keyIdeas,
      ...summary.sections
        .filter((section) => section.name !== OPEN_QUESTIONS_SECTION)
        .flatMap(({ name }) =>
          behind(
            {
              lang,
              file: summary.file,
              now: summary.sections,
              before,
              names: [name],
            },
            {
              lang: translation.lang,
              file: second.file,
              now: second.sections,
              before: secondBefore,
              names: [name],
            },
          ),
        ),
    ];
  });
  return [...cards, ...topics];
};
