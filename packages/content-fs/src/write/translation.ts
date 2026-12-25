import {
  LearnError,
  OPEN_QUESTIONS_SECTION,
  missingTranslationPart,
  readDocument,
  secondLang,
  summaryDocument,
  summaryTemplateFor,
  translatedSummaryFile,
  withDocumentTitle,
  withSummarySections,
  withTranslatedKeyIdea,
  withTranslation,
  withoutTranslation,
  writeDocument,
  type CardTranslationPatch,
  type ContentDocument,
  type ContentLang,
  type SaveTranslationInput,
  type StudyLang,
} from "@wastech-learn/core";
import { calendarDate, type Workspace } from "../workspace.js";
import { applyWrite, blockedBy, type WriteOutcomeOf } from "./apply.js";
import { requireTopic, topicLang } from "./topic-paths.js";

/** An input the schema accepts and the content does not; `field` is the place in the input to fix. */
export const invalidInput = (field: string, reason: string): LearnError =>
  new LearnError("input-invalid", reason, { field });

/** Refuses a second text in any language but the one the primary text is paired with. */
export const requireSecondLang = (
  given: StudyLang,
  primary: ContentLang,
  domain: string,
  field: string,
): void => {
  const second = secondLang(primary, domain);
  if (given === second) return;
  throw invalidInput(
    field,
    second === undefined
      ? `A ${primary} text in ${domain} has no second language`
      : `The second language of a ${primary} text is ${second}`,
  );
};

/** Refuses half a text where a whole one is needed: the card could be neither asked nor graded in it. */
export const requireWholeTranslation = (
  document: ContentDocument,
  translation: Omit<CardTranslationPatch, "lang">,
  field: string,
): void => {
  const missing = missingTranslationPart(document, translation);
  if (missing !== undefined)
    throw invalidInput(
      `${field}.${missing}`,
      `The second text needs its ${missing}`,
    );
};

export interface SavedTranslation {
  readonly topic: string;
  readonly paths: readonly string[];
  /** Ids of the cards that got a second text. */
  readonly cards: readonly string[];
}

/**
 * Writes the second language of a topic that is already captured: the title and sections of
 * `summary.<lang>.md`, the key idea and whole second texts of cards, in one validated transaction. The
 * primary texts are read and never written, so a translation cannot change what the learner approved.
 */
export const saveTranslation = async (
  workspace: Workspace,
  input: SaveTranslationInput,
): Promise<WriteOutcomeOf<SavedTranslation>> => {
  const snapshot = await workspace.snapshot();
  const topic = requireTopic(snapshot, input.topic);
  const { lang } = input;
  const primary = topicLang(snapshot, input.topic);
  requireSecondLang(lang, primary, topic.domain, "lang");

  const files = new Map<string, string>();
  const cards = input.cards ?? [];
  cards.forEach((translation, index) => {
    const card = snapshot.parsed.model.cards.find(
      (candidate) =>
        candidate.id === translation.id && candidate.topic === input.topic,
    );
    const document = readDocument(
      card === undefined ? "" : (snapshot.files.get(card.file) ?? ""),
    );
    if (card === undefined || document === undefined)
      throw new LearnError(
        "card-not-found",
        `Topic ${input.topic} has no card ${translation.id}`,
        { subject: translation.id },
      );
    // A card may have a language of its own, and its pair is then another one than the topic's.
    requireSecondLang(lang, card.lang, card.domain, "lang");
    requireWholeTranslation(document, translation, `cards[${String(index)}]`);
    files.set(
      card.file,
      writeDocument(
        withTranslation(withoutTranslation(document), lang, translation),
      ),
    );
  });

  if (input.keyIdea !== undefined)
    files.set(
      topic.indexPath,
      writeDocument(withTranslatedKeyIdea(topic.index, lang, input.keyIdea)),
    );

  if (input.title !== undefined || input.sections !== undefined) {
    const path = `${topic.dir}/${translatedSummaryFile(lang)}`;
    const template = summaryTemplateFor(topic.domain).filter(
      (name) => name !== OPEN_QUESTIONS_SECTION,
    );
    const sections = input.sections ?? {};
    const updated = calendarDate(
      workspace.options.now(),
      snapshot.config.timezone,
    );
    const existing = snapshot.files.get(path);
    const current = existing === undefined ? undefined : readDocument(existing);
    // The file is there but not in a shape this tool reads: writing it anew would drop the author's text.
    if (existing !== undefined && current === undefined)
      return blockedBy(
        [
          {
            ruleId: "front-matter-missing",
            severity: "error",
            file: path,
            line: 1,
            params: {},
          },
        ],
        { topic: input.topic, paths: [], cards: [] },
      );
    let document: ContentDocument;
    if (current === undefined) {
      if (input.title === undefined)
        throw invalidInput("title", `A new ${path} needs the topic's title`);
      const status = snapshot.parsed.model.topics.find(
        (candidate) => candidate.path === input.topic,
      )?.summary?.frontMatter.status;
      document = summaryDocument({
        title: input.title,
        status: status ?? "active",
        updated,
        template,
        sections,
      });
    } else {
      document = withSummarySections(
        input.title === undefined
          ? current
          : withDocumentTitle(current, input.title),
        { sections, template, updated },
      );
    }
    files.set(path, writeDocument(document));
  }

  return applyWrite(
    workspace,
    {
      basis: snapshot,
      files,
      result: {
        topic: input.topic,
        paths: [...files.keys()],
        cards: cards.map((card) => card.id),
      },
    },
    { dryRun: input.dryRun === true },
  );
};
