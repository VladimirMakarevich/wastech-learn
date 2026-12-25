import type { ContentLang } from "../schema/common.js";
import type {
  CardStatus,
  CardType,
  GoalModuleStatus,
  GoalStatus,
} from "../schema/front-matter.js";
import type { StudyLang } from "../study/lang.js";
import type { TermKind } from "../template.js";

export interface DomainMeta {
  readonly id: string;
  /** Topic paths of the domain, sorted. */
  readonly topics: readonly string[];
}

export interface SummarySection {
  /** The fixed English section key, translated by the UI. */
  readonly name: string;
  readonly html: string;
}

/**
 * What a topic has in its second language, part by part. A part that is not written is absent rather than
 * filled with the primary text: the screen shows the primary one itself and marks it with its own `lang`.
 */
export interface TopicTranslationMeta {
  readonly lang: StudyLang;
  /** The heading of `summary.<lang>.md`, so it comes with the summary. */
  readonly title?: string;
  readonly keyIdeaHtml?: string;
  /** Written sections only, in the order of the file. */
  readonly summary?: readonly SummarySection[];
}

export interface TopicMeta {
  readonly path: string;
  readonly domain: string;
  readonly title: string;
  readonly lang: ContentLang;
  readonly status: string;
  readonly familiarity: string;
  readonly created: string;
  readonly tags: readonly string[];
  readonly related: readonly string[];
  readonly keyIdeaHtml: string;
  readonly summary: readonly SummarySection[];
  readonly materialsHtml: string;
  /** Ids of the topic's cards, sorted. */
  readonly cards: readonly string[];
  /** Terms of `glossary.md` in file order; absent when the topic has no glossary, so such a bundle stays as it was. */
  readonly glossary?: readonly GlossaryTermMeta[];
  /** Absent when nothing is translated, so such a bundle stays as it was. */
  readonly translation?: TopicTranslationMeta;
}

export interface GlossaryTermMeta {
  readonly term: string;
  readonly kind: TermKind;
  readonly definitionHtml: string;
  /** The definition without Markdown marks: the reverse side of a flipped term and the text search folds. */
  readonly definitionText: string;
  /** Id of the topic card that teaches the term, or `null`. */
  readonly card: string | null;
}

export interface RubricItem {
  /** Marked `(!)` in the source: naming it is required for a passing grade. */
  readonly required: boolean;
  readonly html: string;
}

/** The card in its second language: everything the language changes, and nothing it does not. */
export interface CardTranslationEntry {
  readonly lang: ContentLang;
  readonly questionHtml: string;
  readonly reverseHtml: string | null;
  readonly answerHtml: string;
  readonly rubric: readonly RubricItem[];
  readonly explanationHtml: string;
  readonly contentHash: string;
}

export interface CardEntry {
  readonly id: string;
  readonly topic: string;
  readonly domain: string;
  readonly type: CardType;
  readonly status: CardStatus;
  readonly bloom: string;
  readonly grading: string;
  readonly idea: string | null;
  readonly tags: readonly string[];
  /** `YYYY-MM-DD` from the front matter: new cards of a topic come up in the order they were captured. */
  readonly created: string;
  readonly lang: ContentLang;
  readonly langPair: string | null;
  readonly title: string;
  readonly variants: readonly string[];
  /** Repository-relative path of the card's file, for opening it in an editor. */
  readonly file: string;
  /** Cloze gaps are `<span class="cloze" data-cloze="N">`, so the UI hides the gap of the variant shown. */
  readonly questionHtml: string;
  /**
   * What the reverse variant asks, for a two-way card: the answer side, and for a vocab card without its
   * example sentence, which would give the word away. `null` when the card has no `rev` variant.
   */
  readonly reverseHtml: string | null;
  readonly answerHtml: string;
  readonly rubric: readonly RubricItem[];
  readonly explanationHtml: string;
  readonly sourcesHtml: string;
  readonly contentHash: string;
  /** Absent without a complete translation, so such a bundle stays as it was. */
  readonly translation?: CardTranslationEntry;
}

export interface GoalPhaseMeta {
  readonly id: string;
  readonly title: string;
  /** Runs alongside the main line instead of after the phase before it. */
  readonly parallel: boolean;
}

export interface GoalTopicMeta {
  readonly path: string;
  /** Whether a topic with this path is in the content: the screen shows a planned one differently. */
  readonly captured: boolean;
  /** The topic's own title once captured, the module's title for it before, `null` when neither exists. */
  readonly title: string | null;
}

export interface GoalExerciseMeta {
  /** The Markdown a writer compares before it ticks the item, so an edit made meanwhile is not overwritten. */
  readonly text: string;
  /** The text without Markdown marks, for a line that shows it unrendered, such as a step. */
  readonly plain: string;
  readonly html: string;
  readonly done: boolean;
  readonly doneOn: string | null;
}

export interface GoalModuleMeta {
  readonly id: string;
  readonly order: number;
  readonly phase: string;
  readonly status: GoalModuleStatus;
  /** The module's `#` heading, or its id when the file has none. */
  readonly title: string;
  readonly outcomeHtml: string;
  readonly topics: readonly GoalTopicMeta[];
  readonly exercises: readonly GoalExerciseMeta[];
  /** Repository-relative path of the module's file, for opening it in an editor. */
  readonly file: string;
}

/**
 * A learning goal as the screens show it. Progress is not here: it depends on the review log and the
 * moment, which the bundle does not know, so the app computes it next to the queue.
 */
export interface GoalMeta {
  readonly slug: string;
  readonly title: string;
  readonly lang: ContentLang;
  /** The language to study the goal's cards in; absent when the passport names none. */
  readonly studyLang?: StudyLang;
  readonly status: GoalStatus;
  readonly focus: boolean;
  readonly created: string;
  readonly horizon: string | null;
  readonly origin: string;
  readonly phases: readonly GoalPhaseMeta[];
  readonly whyHtml: string;
  readonly readyWhenHtml: string;
  readonly rhythmHtml: string;
  /** In the order of the phases, then `NN`; a module of an unknown phase comes last. */
  readonly modules: readonly GoalModuleMeta[];
  /** Repository-relative path of the passport, `goals/<slug>/index.md`. */
  readonly file: string;
}

/**
 * What the app reads instead of the content repository: metadata and pre-rendered, sanitized HTML. It is
 * derived from the content and never committed there. The search index and the goals are optional fields,
 * so a bundle without them is still version 1.
 */
export interface ContentBundle {
  readonly version: 1;
  readonly builtAt: string;
  readonly domains: readonly DomainMeta[];
  readonly topics: readonly TopicMeta[];
  readonly cards: readonly CardEntry[];
  /** Repository paths of local images that are not inlined, for the host to serve. */
  readonly assets: Readonly<Record<string, string>>;
  /** The serialized search index over topics and cards; `loadSearchIndex` restores it. */
  readonly searchIndex?: string;
  /** Sorted by slug; absent when the repository has no goals, so such a bundle stays as it was. */
  readonly goals?: readonly GoalMeta[];
}
