import * as z from "zod";
import {
  CARD_ID_PATTERN,
  CONTENT_LANGS,
  ORIGINS,
  isoDateSchema,
  kebabSchema,
  topicPathSchema,
} from "./common.js";
import { STUDY_LANGS } from "../study/lang.js";

/**
 * Every card type the content model knows, the MVP ones and those planned for later. A type outside this
 * list is a typo; a planned type is accepted so a card can be drafted before its renderer exists.
 */
export const CARD_TYPES = [
  "basic",
  "cloze",
  "reversed",
  "why",
  "compare",
  "scenario",
  "vocab",
  "grammar-cloze",
  "design",
  "bug",
  "explain",
  "occlusion",
  "draw",
  "salience",
] as const;
export type CardType = (typeof CARD_TYPES)[number];

export const CARD_STATUSES = ["draft", "active", "retired"] as const;
export type CardStatus = (typeof CARD_STATUSES)[number];

export const BLOOM_LEVELS = [
  "remember",
  "understand",
  "apply",
  "analyze",
  "evaluate",
  "create",
] as const;
export type BloomLevel = (typeof BLOOM_LEVELS)[number];

export const GRADINGS = ["self", "ai", "none"] as const;

export const TOPIC_STATUSES = ["draft", "active", "archived"] as const;
export const FAMILIARITIES = ["new", "familiar"] as const;
export const LANG_PAIRS = ["pl-ru", "pl-en"] as const;

export const cardFrontMatterSchema = z.object({
  id: z.string().regex(CARD_ID_PATTERN, {
    error: "Expected 8 lower-case Crockford base32 characters",
  }),
  type: z.enum(CARD_TYPES),
  status: z.enum(CARD_STATUSES),
  bloom: z.enum(BLOOM_LEVELS),
  grading: z.enum(GRADINGS),
  idea: kebabSchema.optional(),
  tags: z.array(kebabSchema).optional(),
  origin: z.enum(ORIGINS),
  created: isoDateSchema,
  lang: z.enum(CONTENT_LANGS).optional(),
  langPair: z.enum(LANG_PAIRS).optional(),
});
export type CardFrontMatter = z.infer<typeof cardFrontMatterSchema>;

export const topicIndexFrontMatterSchema = z.object({
  title: z.string().min(1),
  domain: kebabSchema,
  lang: z.enum(CONTENT_LANGS),
  status: z.enum(TOPIC_STATUSES),
  familiarity: z.enum(FAMILIARITIES),
  created: isoDateSchema,
  origin: z.enum(ORIGINS),
  tags: z.array(kebabSchema).optional(),
  related: z
    .array(
      z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/, {
        error: "Expected <domain>/<topic>",
      }),
    )
    .optional(),
});
export type TopicIndexFrontMatter = z.infer<typeof topicIndexFrontMatterSchema>;

// The summary moves with its topic, so it takes the topic's statuses: a free string let a typo through.
export const summaryFrontMatterSchema = z.object({
  status: z.enum(TOPIC_STATUSES),
  updated: isoDateSchema,
});
export type SummaryFrontMatter = z.infer<typeof summaryFrontMatterSchema>;

export const materialsFrontMatterSchema = z.object({
  updated: isoDateSchema,
});
export type MaterialsFrontMatter = z.infer<typeof materialsFrontMatterSchema>;

export const glossaryFrontMatterSchema = z.object({
  updated: isoDateSchema,
});
export type GlossaryFrontMatter = z.infer<typeof glossaryFrontMatterSchema>;

export const GOAL_STATUSES = ["draft", "active", "done", "archived"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

// A module is either being planned or part of the plan; finishing is a property of the goal, not of one
// of its modules.
export const GOAL_MODULE_STATUSES = ["draft", "active"] as const;
export type GoalModuleStatus = (typeof GOAL_MODULE_STATUSES)[number];

export const goalPhaseSchema = z.object({
  id: kebabSchema,
  title: z.string().min(1),
  parallel: z.boolean().optional(),
});
export type GoalPhase = z.infer<typeof goalPhaseSchema>;

export const goalIndexFrontMatterSchema = z.object({
  title: z.string().min(1),
  lang: z.enum(CONTENT_LANGS),
  // Which language the goal is prepared for; `lang` is only the language the plan itself is written in.
  studyLang: z.enum(STUDY_LANGS).optional(),
  status: z.enum(GOAL_STATUSES),
  focus: z.boolean().optional(),
  created: isoDateSchema,
  horizon: isoDateSchema.optional(),
  origin: z.enum(ORIGINS),
  // Modules name their phase by id, so two phases with one id would make a module's place ambiguous; the
  // error points at the second one, the line to change.
  phases: z.array(goalPhaseSchema).superRefine((phases, ctx) => {
    phases.forEach((phase, index) => {
      if (phases.findIndex((other) => other.id === phase.id) !== index)
        ctx.addIssue({
          code: "custom",
          message: `Phase id ${phase.id} is used twice`,
          path: [index, "id"],
        });
    });
  }),
});
export type GoalIndexFrontMatter = z.infer<typeof goalIndexFrontMatterSchema>;

/**
 * A topic of a module: its path alone, or with the title to show while the topic is only planned. Both
 * forms are accepted because a plan is mostly written before the topics exist, and a path alone reads
 * badly on the screen.
 */
export const goalTopicEntrySchema = z.union([
  topicPathSchema,
  z.object({ path: topicPathSchema, title: z.string().min(1) }),
]);
export type GoalTopicEntry = z.infer<typeof goalTopicEntrySchema>;

export const goalModuleFrontMatterSchema = z.object({
  phase: kebabSchema,
  status: z.enum(GOAL_MODULE_STATUSES),
  // A module may consist of exercises only, such as a weekly mock interview.
  topics: z.array(goalTopicEntrySchema).default([]),
});
export type GoalModuleFrontMatter = z.infer<typeof goalModuleFrontMatterSchema>;
