import { compareFindings, type Finding } from "../finding.js";
import type { Card, ContentModel } from "../model.js";
import { parseContent, type ContentFiles } from "../parse/content.js";
import { checkActiveEdit } from "./rules/active-edit.js";
import { checkAnswerPoints } from "./rules/answer-points.js";
import { checkAnswerWords } from "./rules/answer-words.js";
import { checkCloze } from "./rules/cloze.js";
import { checkCodeSize } from "./rules/code-size.js";
import { checkDiagramFresh } from "./rules/diagram-fresh.js";
import { checkGlossaries } from "./rules/glossary.js";
import { checkGoals } from "./rules/goals.js";
import { checkIdUnique } from "./rules/id-unique.js";
import { PRESET_COPY_FILE, checkPresetDrift } from "./rules/preset-drift.js";
import { checkQuestionWords } from "./rules/question-words.js";
import { checkRubric } from "./rules/rubric.js";
import { checkSummaryLink } from "./rules/summary-link.js";
import { checkTranslationBehind } from "./rules/translation-behind.js";
import {
  checkCardTranslation,
  checkTopicTranslations,
  withoutSecondLang,
  type TopicWithoutSecondLang,
} from "./rules/translation.js";
import { checkVocab } from "./rules/vocab.js";

const CARD_RULES: readonly ((card: Card) => readonly Finding[])[] = [
  checkQuestionWords,
  checkAnswerWords,
  checkAnswerPoints,
  checkRubric,
  checkCodeSize,
  checkCloze,
  checkVocab,
  checkSummaryLink,
  checkCardTranslation,
];

export interface CheckInput {
  readonly files: ContentFiles;
  /** Text of the canonical mdlint preset; without it the preset copy is not compared. */
  readonly preset?: string;
  /** Previous text of the same files, for the large-edit warning; without it the warning is off. */
  readonly baseline?: ReadonlyMap<string, string>;
  /**
   * Files the last commit does not have, so a file missing from `baseline` is known to be either new or
   * unchanged. Without it, whether one language fell behind the other is not checked.
   */
  readonly added?: ReadonlySet<string>;
}

/** Topics a goal plans that are not written yet: a plan ahead of the content, not an error. */
export interface PlannedGoalTopics {
  readonly goal: string;
  /** Topic paths in the order of the modules and their `topics`, each once. */
  readonly topics: readonly string[];
}

export interface CheckResult {
  readonly model: ContentModel;
  readonly findings: readonly Finding[];
  /** Per active or draft goal with planned topics, in slug order; the exit code never depends on it. */
  readonly plannedTopics: readonly PlannedGoalTopics[];
  /** Topics with something left in one language only, in path order; the exit code never depends on it. */
  readonly withoutSecondLang: readonly TopicWithoutSecondLang[];
  readonly errorCount: number;
  readonly warningCount: number;
}

// A goal that is done or archived is no longer followed: what it never captured is not a plan any more.
const FOLLOWED_GOALS: ReadonlySet<string> = new Set(["active", "draft"]);

const plannedTopics = (model: ContentModel): PlannedGoalTopics[] => {
  const captured = new Set(model.topics.map((topic) => topic.path));
  return model.goals
    .filter((goal) => FOLLOWED_GOALS.has(goal.index.frontMatter.status))
    .map((goal) => ({
      goal: goal.slug,
      topics: [
        ...new Set(
          goal.modules.flatMap((module) =>
            module.topics.map((topic) => topic.path),
          ),
        ),
      ].filter((path) => !captured.has(path)),
    }))
    .filter((entry) => entry.topics.length > 0);
};

/**
 * The second validation tier: everything about content that a one-file Markdown linter cannot or should
 * not know. Pure over its inputs, so the CLI, the MCP server before a write and a test run the same rules.
 */
export const checkContent = async (input: CheckInput): Promise<CheckResult> => {
  const { model, findings: parseFindings } = await parseContent(input.files);
  const findings: Finding[] = [
    ...parseFindings,
    ...model.cards.flatMap((card) => CARD_RULES.flatMap((rule) => rule(card))),
    ...checkIdUnique(model.cards),
    ...checkGoals(model.goals, input.files),
    ...checkGlossaries(model.topics, model.cards),
    ...checkTopicTranslations(model.topics, input.files),
    ...(await checkDiagramFresh(model.diagrams)),
    ...(input.baseline === undefined
      ? []
      : checkActiveEdit(model.cards, input.baseline)),
    ...(input.baseline === undefined || input.added === undefined
      ? []
      : checkTranslationBehind(model, input.files, {
          baseline: input.baseline,
          added: input.added,
        })),
    ...(input.preset === undefined
      ? []
      : checkPresetDrift(input.preset, input.files.get(PRESET_COPY_FILE))),
  ];
  findings.sort(compareFindings);
  return {
    model,
    findings,
    plannedTopics: plannedTopics(model),
    withoutSecondLang: withoutSecondLang(model),
    errorCount: findings.filter((finding) => finding.severity === "error")
      .length,
    warningCount: findings.filter((finding) => finding.severity === "warning")
      .length,
  };
};
