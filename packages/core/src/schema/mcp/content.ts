import * as z from "zod";
import {
  CARD_ID_PATTERN,
  CONTENT_LANGS,
  ORIGINS,
  goalSlugSchema,
  isoDateSchema,
  kebabSchema,
  topicPathSchema,
} from "../common.js";
import {
  BLOOM_LEVELS,
  CARD_TYPES,
  FAMILIARITIES,
  GOAL_MODULE_STATUSES,
  GOAL_STATUSES,
  GRADINGS,
  LANG_PAIRS,
  goalPhaseSchema,
  goalTopicEntrySchema,
} from "../front-matter.js";
import {
  MATERIAL_KINDS,
  MATERIAL_STATUSES,
  OPEN_QUESTIONS_SECTION,
  SUMMARY_SECTIONS,
  SUMMARY_SECTION_NAMES,
  TERM_KINDS,
} from "../../template.js";
import { STUDY_LANGS } from "../../study/lang.js";
import { parseMarkdown } from "../../parse/markdown.js";
import { mutationShape, repoPathSchema, requireRequestId } from "./common.js";

const cardIdSchema = z.string().regex(CARD_ID_PATTERN, {
  error: "Expected 8 lower-case Crockford base32 characters",
});

const markdownSchema = z.string().trim().min(1);

const hasSectionHeading = (markdown: string): boolean =>
  parseMarkdown(markdown).children.some(
    (node) => node.type === "heading" && node.depth <= 2,
  );

/**
 * Markdown that goes under a `##` section of a file. A `#`/`##` heading in it, or a line underlined with
 * `---`, would start a new section when the file is read back, and the text after it would be lost from
 * the field it was written for; `###` and deeper stay inside the section.
 */
const sectionTextSchema = (base: z.ZodString) =>
  base.refine((markdown) => !hasSectionHeading(markdown), {
    error:
      "Use ### or deeper for headings here, and no line underlined with --- or ===",
  });

const sectionMarkdownSchema = sectionTextSchema(markdownSchema);

/** Section name → Markdown of a summary; an empty string empties the section. */
export const summarySectionsSchema = z.partialRecord(
  z.enum(SUMMARY_SECTION_NAMES),
  sectionTextSchema(z.string()),
);
export type SummarySections = z.infer<typeof summarySectionsSchema>;

export const pretestItemSchema = z.strictObject({
  question: markdownSchema,
  answer: markdownSchema.optional(),
  /** 1 guess, 2 unsure, 3 sure: the same scale review events record. */
  confidence: z.literal([1, 2, 3]).optional(),
});
export type PretestItem = z.infer<typeof pretestItemSchema>;

export const createTopicInputSchema = z
  .strictObject({
    domain: kebabSchema,
    topic: kebabSchema,
    title: markdownSchema.max(120),
    lang: z.enum(CONTENT_LANGS),
    familiarity: z.enum(FAMILIARITIES),
    keyIdea: sectionMarkdownSchema,
    pretest: z.array(pretestItemSchema).max(10).default([]),
    tags: z.array(kebabSchema).optional(),
    related: z.array(topicPathSchema).optional(),
    origin: z.enum(ORIGINS).default("claude-code"),
    /** With `module`: the topic joins that module of an existing goal in the same write. */
    goal: goalSlugSchema.optional(),
    module: kebabSchema.optional(),
    ...mutationShape,
  })
  .refine(
    (input) => (input.goal === undefined) === (input.module === undefined),
    {
      // A goal plans topics only inside its modules, so one without the other names no place.
      error: "Pass goal and module together",
      path: ["module"],
    },
  )
  .superRefine(requireRequestId);
export type CreateTopicInput = z.infer<typeof createTopicInputSchema>;

export const cardSourceSchema = z.strictObject({
  title: markdownSchema,
  url: z.string().trim().min(1),
});
export type CardSource = z.infer<typeof cardSourceSchema>;

const cardTextShape = {
  question: sectionMarkdownSchema,
  answer: sectionMarkdownSchema,
  /** Checklist points; a required one starts with `(!)`. */
  rubric: z.array(markdownSchema).optional(),
  explanation: sectionMarkdownSchema.optional(),
};

/** The card in the other language of the ru/en pair: the parts of the primary text, all of them. */
export const cardTranslationSchema = z.strictObject({
  lang: z.enum(STUDY_LANGS),
  ...cardTextShape,
});
export type CardTranslationFields = z.infer<typeof cardTranslationSchema>;

const cardTranslationPatchSchema = z.strictObject({
  ...z.strictObject(cardTextShape).partial().shape,
  lang: z.enum(STUDY_LANGS),
});
export type CardTranslationPatch = z.infer<typeof cardTranslationPatchSchema>;

/** What a tool may say about a card; the id, origin and creation date are the tool's to assign. */
export const cardFieldsSchema = z.strictObject({
  /** Short `#` title for lists, search and the topic's `## Cards`; never shown while recalling. */
  title: markdownSchema.max(120),
  type: z.enum(CARD_TYPES),
  bloom: z.enum(BLOOM_LEVELS),
  grading: z.enum(GRADINGS),
  /** A new card is a candidate until the learner picks it; `retired` is reached only through an update. */
  status: z.enum(["draft", "active"]),
  idea: kebabSchema.optional(),
  tags: z.array(kebabSchema).optional(),
  lang: z.enum(CONTENT_LANGS).optional(),
  langPair: z.enum(LANG_PAIRS).optional(),
  ...cardTextShape,
  /** The same card in the second language of its topic; written into the same file. */
  translation: cardTranslationSchema.optional(),
  sources: z.array(cardSourceSchema).default([]),
});
export type CardFields = z.infer<typeof cardFieldsSchema>;

export const addCardsInputSchema = z
  .strictObject({
    topic: topicPathSchema,
    cards: z.array(cardFieldsSchema).min(1).max(20),
    origin: z.enum(ORIGINS).default("claude-code"),
    ...mutationShape,
  })
  .superRefine(requireRequestId);
export type AddCardsInput = z.infer<typeof addCardsInputSchema>;

export const cardPatchSchema = cardFieldsSchema
  .omit({ status: true, sources: true, translation: true })
  .extend({
    status: z.enum(["draft", "active", "retired"]),
    sources: z.array(cardSourceSchema),
    /** Only the parts given change; `null` takes the whole second text off the card. */
    translation: cardTranslationPatchSchema.nullable(),
  })
  .partial();
export type CardPatch = z.infer<typeof cardPatchSchema>;

export const updateCardInputSchema = z
  .strictObject({
    id: cardIdSchema,
    fields: cardPatchSchema,
    /**
     * The learner decided the card now asks or means something else: its history no longer describes
     * the new text, so the old card retires and the new text starts as a new card with a fresh id.
     */
    meaningChanged: z.boolean().default(false),
    ...mutationShape,
  })
  .superRefine((input, ctx) => {
    // A new card starts with whole texts only: a part of the old translation would describe the old card.
    if (!input.meaningChanged || !input.fields.translation) return;
    for (const part of ["question", "answer"] as const)
      if (input.fields.translation[part] === undefined)
        ctx.addIssue({
          code: "custom",
          path: ["fields", "translation", part],
          message: "With meaningChanged the second text has to be given whole",
        });
  })
  .superRefine(requireRequestId);
export type UpdateCardInput = z.infer<typeof updateCardInputSchema>;

export const saveSummaryInputSchema = z
  .strictObject({
    topic: topicPathSchema,
    /** Section name → Markdown; sections left out keep their current text. */
    sections: summarySectionsSchema,
    status: z.string().trim().min(1).optional(),
    /**
     * Import into an existing topic: empty sections take the text, sections that already say something
     * keep it, and the new version is parked under Open questions instead of overwriting the author.
     */
    merge: z.boolean().default(false),
    ...mutationShape,
  })
  .superRefine(requireRequestId);
export type SaveSummaryInput = z.infer<typeof saveSummaryInputSchema>;

const TRANSLATED_SUMMARY_SECTIONS = SUMMARY_SECTIONS.filter(
  (name) => name !== OPEN_QUESTIONS_SECTION,
);

const translatedCardSchema = z.strictObject({
  id: cardIdSchema,
  ...cardTextShape,
});

/** The second language of a topic already captured, in parts of any size; primary texts are never written. */
export const saveTranslationInputSchema = z
  .strictObject({
    topic: topicPathSchema,
    lang: z.enum(STUDY_LANGS),
    /** The topic's title in `lang`: the heading of `summary.<lang>.md`, needed to create that file. */
    title: markdownSchema.max(120).optional(),
    keyIdea: sectionMarkdownSchema.optional(),
    /** Section name → Markdown of `summary.<lang>.md`; sections left out keep their text. */
    sections: z
      .partialRecord(z.enum(TRANSLATED_SUMMARY_SECTIONS), sectionMarkdownSchema)
      .optional(),
    cards: z.array(translatedCardSchema).min(1).max(20).optional(),
    ...mutationShape,
  })
  .superRefine((input, ctx) => {
    if (
      input.title === undefined &&
      input.keyIdea === undefined &&
      input.sections === undefined &&
      input.cards === undefined
    )
      ctx.addIssue({
        code: "custom",
        path: ["cards"],
        message: "Pass a title, a key idea, sections or cards to write",
      });
    (input.cards ?? []).forEach((card, index) => {
      if (input.cards?.findIndex((other) => other.id === card.id) !== index)
        ctx.addIssue({
          code: "custom",
          path: ["cards", index, "id"],
          message: `Card ${card.id} is given twice`,
        });
    });
  })
  .superRefine(requireRequestId);
export type SaveTranslationInput = z.infer<typeof saveTranslationInputSchema>;

export const materialItemSchema = z.strictObject({
  title: markdownSchema,
  url: z.string().trim().min(1),
  kind: z.enum(MATERIAL_KINDS),
  why: markdownSchema,
  status: z.enum(MATERIAL_STATUSES).default("to-read"),
});
export type MaterialItem = z.infer<typeof materialItemSchema>;

export const saveMaterialsInputSchema = z
  .strictObject({
    topic: topicPathSchema,
    items: z.array(materialItemSchema).min(1).max(30),
    ...mutationShape,
  })
  .superRefine(requireRequestId);
export type SaveMaterialsInput = z.infer<typeof saveMaterialsInputSchema>;

// A term is a table cell and a list label: one short line, never a paragraph.
const termSchema = z.string().trim().min(1).max(80);

export const termItemSchema = z.strictObject({
  term: termSchema,
  kind: z.enum(TERM_KINDS).default("term"),
  definition: markdownSchema.max(400),
});
export type TermItem = z.infer<typeof termItemSchema>;

export const saveTermsInputSchema = z
  .strictObject({
    topic: topicPathSchema,
    terms: z.array(termItemSchema).min(1).max(40),
    ...mutationShape,
  })
  .superRefine(requireRequestId);
export type SaveTermsInput = z.infer<typeof saveTermsInputSchema>;

export const rememberTermInputSchema = z
  .strictObject({
    topic: topicPathSchema,
    term: termSchema,
    origin: z.enum(ORIGINS).default("claude-code"),
    ...mutationShape,
  })
  .superRefine(requireRequestId);
export type RememberTermInput = z.infer<typeof rememberTermInputSchema>;

export const saveDiagramInputSchema = z
  .strictObject({
    topic: topicPathSchema,
    name: kebabSchema,
    format: z.literal("mermaid"),
    source: z.string().trim().min(1).max(20_000),
    /** What the diagram shows, for a reader who cannot see it; the embed snippet carries it. */
    alt: z.string().trim().min(1, { error: "A diagram needs alt text" }),
    ...mutationShape,
  })
  .superRefine(requireRequestId);
export type SaveDiagramInput = z.infer<typeof saveDiagramInputSchema>;

const lineSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((text) => !/[\r\n]/.test(text), {
    error: "Keep it on one line",
  });

/**
 * One exercise as the text after `- [ ] `. A line break or a checkbox of its own would make the
 * item read back as another text, and the exercise could no longer be addressed by it.
 */
const exerciseTextSchema = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .refine((text) => !/[\r\n]/.test(text), { error: "Keep it on one line" })
  .refine((text) => !/^\[[ xX]\]/.test(text), {
    error: "Write the exercise without a checkbox",
  });

const topicEntryPath = (entry: z.infer<typeof goalTopicEntrySchema>): string =>
  typeof entry === "string" ? entry : entry.path;

/**
 * A module named by its id. A new id creates the file `NN-<id>.md`; for a module already there only the
 * fields given change, topics and exercises are only added to or, for topics, taken out by path.
 */
export const saveGoalModuleSchema = z
  .strictObject({
    id: kebabSchema,
    /** `NN` of a new module's file name; left out, after every number taken, the input's own included. */
    order: z.int().min(1).max(99).optional(),
    title: lineSchema.optional(),
    phase: kebabSchema.optional(),
    status: z.enum(GOAL_MODULE_STATUSES).optional(),
    outcome: sectionMarkdownSchema.optional(),
    addTopics: z.array(goalTopicEntrySchema).max(30).optional(),
    removeTopics: z.array(topicPathSchema).max(30).optional(),
    addExercises: z.array(exerciseTextSchema).max(30).optional(),
  })
  .superRefine((module, ctx) => {
    const removed = new Set(module.removeTopics ?? []);
    (module.addTopics ?? []).forEach((entry, index) => {
      if (removed.has(topicEntryPath(entry)))
        ctx.addIssue({
          code: "custom",
          path: ["addTopics", index],
          message: "A topic is either added or removed, not both",
        });
    });
  });
export type SaveGoalModule = z.infer<typeof saveGoalModuleSchema>;

export const saveGoalInputSchema = z
  .strictObject({
    /** The folder name under `goals/`: a new one creates the goal. */
    goal: kebabSchema,
    title: lineSchema.optional(),
    /** The language the plan is written in. */
    lang: z.enum(CONTENT_LANGS).optional(),
    /** The language to study the goal's cards in; `null` takes the key off. */
    studyLang: z.enum(STUDY_LANGS).nullable().optional(),
    status: z.enum(GOAL_STATUSES).optional(),
    /** `null` takes the horizon off. */
    horizon: isoDateSchema.nullable().optional(),
    /** The whole list of phases in their order; it replaces the list in the file. */
    phases: z.array(goalPhaseSchema.strict()).min(1).max(12).optional(),
    why: sectionMarkdownSchema.optional(),
    readyWhen: sectionMarkdownSchema.optional(),
    rhythm: sectionMarkdownSchema.optional(),
    /** `true` takes the focus off any other goal in the same write; `false` takes it off this one and, if it held it, off any other. */
    focus: z.boolean().optional(),
    origin: z.enum(ORIGINS).default("claude-code"),
    modules: z.array(saveGoalModuleSchema).max(30).default([]),
    ...mutationShape,
  })
  .superRefine((input, ctx) => {
    input.modules.forEach((module, index) => {
      if (input.modules.findIndex((other) => other.id === module.id) !== index)
        ctx.addIssue({
          code: "custom",
          path: ["modules", index, "id"],
          message: `Module ${module.id} is named twice`,
        });
    });
    (input.phases ?? []).forEach((phase, index) => {
      if (input.phases?.findIndex((other) => other.id === phase.id) !== index)
        ctx.addIssue({
          code: "custom",
          path: ["phases", index, "id"],
          message: `Phase id ${phase.id} is used twice`,
        });
    });
  })
  .superRefine(requireRequestId);
export type SaveGoalInput = z.infer<typeof saveGoalInputSchema>;

/**
 * Ticks or unticks one exercise. It has no id, so it is named by its place among the module's exercises
 * (from zero) and the text `goal_status` showed there: a list edited since is refused, not guessed.
 */
export const markExerciseInputSchema = z
  .strictObject({
    goal: goalSlugSchema,
    module: kebabSchema,
    index: z.int().nonnegative().max(999),
    text: z.string().trim().min(1).max(4000),
    done: z.boolean().default(true),
    ...mutationShape,
  })
  .superRefine(requireRequestId);
export type MarkExerciseInput = z.infer<typeof markExerciseInputSchema>;

export const draftFileSchema = z.strictObject({
  path: repoPathSchema,
  content: z.string().max(200_000),
});

export const validateInputSchema = z
  .strictObject({
    paths: z.array(repoPathSchema).max(50).optional(),
    drafts: z.array(draftFileSchema).max(20).optional(),
  })
  .refine(
    (input) => (input.paths?.length ?? 0) + (input.drafts?.length ?? 0) > 0,
    { error: "Name paths to check or pass drafts", path: ["paths"] },
  );
export type ValidateInput = z.infer<typeof validateInputSchema>;

export const searchInputSchema = z.strictObject({
  query: z.string().trim().min(1).max(300),
  kind: z.enum(["topic", "card", "term"]).optional(),
  domain: kebabSchema.optional(),
  type: z.enum(CARD_TYPES).optional(),
  status: z.enum(["draft", "active", "retired", "archived"]).optional(),
  limit: z.int().min(1).max(20).default(8),
});
export type SearchInput = z.infer<typeof searchInputSchema>;
