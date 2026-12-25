import * as z from "zod";
import {
  CARD_ID_PATTERN,
  CONTENT_LANGS,
  goalSlugSchema,
  kebabSchema,
  topicPathSchema,
} from "../common.js";
import { requestIdSchema } from "./common.js";

const reviewItemSchema = z
  .string()
  .regex(new RegExp(`^${CARD_ID_PATTERN.source.slice(1, -1)}:[a-z0-9]+$`), {
    error: "Expected <cardId>:<variant>",
  });

export const queueStatusInputSchema = z.strictObject({});

/** Every field given narrows the scope further: a goal with a domain asks the goal's topics of that domain. */
export const quizScopeSchema = z
  .strictObject({
    domain: kebabSchema.optional(),
    topic: topicPathSchema.optional(),
    tag: kebabSchema.optional(),
    goal: goalSlugSchema.optional(),
    /** A module of `goal`, by the id after `NN-` in its file name. */
    module: kebabSchema.optional(),
  })
  .refine((scope) => scope.module === undefined || scope.goal !== undefined, {
    error: "A module needs its goal",
    path: ["module"],
  });
export type QuizScope = z.infer<typeof quizScopeSchema>;

/**
 * `review` asks what is due and moves the schedule; `practice` drills any active card without touching
 * it, for cramming before an interview or right after capture.
 */
export const QUIZ_MODES = ["review", "practice"] as const;

export const quizNextInputSchema = z.strictObject({
  // A batch of ten keeps one chat turn short and leaves room to stop; the subscription limit pays for each.
  limit: z.int().min(1).max(10).default(5),
  scope: quizScopeSchema.optional(),
  mode: z.enum(QUIZ_MODES).default("review"),
  /** A wish: a card without a text in it comes in its own language, so a batch never skips a card. */
  lang: z.enum(CONTENT_LANGS).optional(),
});
export type QuizNextInput = z.infer<typeof quizNextInputSchema>;

/** Without `goal`, every active goal, the one in focus first. */
export const goalStatusInputSchema = z.strictObject({
  goal: goalSlugSchema.optional(),
});
export type GoalStatusInput = z.infer<typeof goalStatusInputSchema>;

/**
 * The language the question was asked in. The server keeps no memory of what it asked, so for a card with
 * two texts the caller has to say it; for a card with one it may be left out.
 */
const answeredLangSchema = z.enum(CONTENT_LANGS).optional();

export const revealInputSchema = z.strictObject({
  item: reviewItemSchema,
  lang: answeredLangSchema,
});
export type RevealInput = z.infer<typeof revealInputSchema>;

const ratingSchema = z.literal([1, 2, 3, 4]);

export const recordReviewInputSchema = z.strictObject({
  item: reviewItemSchema,
  lang: answeredLangSchema,
  /** The learner's final rating: Again 1, Hard 2, Good 3, Easy 4. */
  rating: ratingSchema,
  /** What the AI proposed before the learner decided; kept to see how often the two disagree. */
  aiSuggested: ratingSchema.optional(),
  grader: z
    .string()
    .regex(/^(self|ai:[a-z0-9-]+)$/, {
      error: "Expected self or ai:<client>",
    })
    .default("self"),
  confidence: z.literal([1, 2, 3]).optional(),
  durMs: z.int().nonnegative().max(86_400_000).optional(),
  mode: z.enum(QUIZ_MODES).default("review"),
  requestId: requestIdSchema,
});
export type RecordReviewInput = z.infer<typeof recordReviewInputSchema>;

export const undoLastInputSchema = z.strictObject({
  requestId: requestIdSchema,
});
export type UndoLastInput = z.infer<typeof undoLastInputSchema>;
