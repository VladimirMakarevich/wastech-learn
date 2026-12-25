import type { Finding } from "./finding.js";
import type { Section } from "./parse/sections.js";
import type { ContentLang } from "./schema/common.js";
import type {
  CardFrontMatter,
  GoalIndexFrontMatter,
  GlossaryFrontMatter,
  GoalModuleFrontMatter,
  MaterialsFrontMatter,
  SummaryFrontMatter,
  TopicIndexFrontMatter,
} from "./schema/front-matter.js";
import type { StudyLang } from "./study/lang.js";

/** One Markdown file of a topic or a goal after its front matter passed the schema. */
export interface TopicDoc<FrontMatter> {
  readonly file: string;
  readonly frontMatter: FrontMatter;
  readonly title: string | undefined;
  readonly sections: readonly Section[];
}

/** The parts of a topic written in its second language. Each is optional on its own: a missing part is
 * shown in the primary language, and only the reader of the topic knows how to say so. */
export interface TopicTranslation {
  readonly lang: StudyLang;
  readonly keyIdea: Section | undefined;
  /** `summary.<lang>.md`; its `#` heading is the topic's title in this language. */
  readonly summary: TopicDoc<SummaryFrontMatter> | undefined;
}

export interface Topic {
  /** `<domain>/<topic>`: the topic's identity, independent of where the content repository lives. */
  readonly path: string;
  readonly domain: string;
  /** Repository-relative folder, `content/<domain>/<topic>`. */
  readonly dir: string;
  readonly index: TopicDoc<TopicIndexFrontMatter>;
  readonly summary: TopicDoc<SummaryFrontMatter> | undefined;
  readonly materials: TopicDoc<MaterialsFrontMatter> | undefined;
  /** Optional: most topics have no glossary, and its absence is not a finding. */
  readonly glossary: TopicDoc<GlossaryFrontMatter> | undefined;
  /** Absent when nothing of the topic is translated. */
  readonly translation: TopicTranslation | undefined;
}

/** One language's text of a card, with what tells whether it changed since it was last answered. */
export interface CardText {
  readonly lang: ContentLang;
  readonly question: Section;
  readonly answer: Section;
  readonly rubric: Section | undefined;
  readonly explanation: Section | undefined;
  readonly contentHash: string;
}

export interface Card {
  readonly file: string;
  readonly id: string;
  /** Path of the owning topic, `<domain>/<topic>`. */
  readonly topic: string;
  readonly domain: string;
  readonly frontMatter: CardFrontMatter;
  /** The card's own `lang` or, as almost always, its topic's. */
  readonly lang: ContentLang;
  readonly title: string | undefined;
  readonly sections: readonly Section[];
  readonly question: Section;
  readonly answer: Section;
  readonly variants: readonly string[];
  /** Scheduled units, `<id>:<variant>`, in variant order. */
  readonly items: readonly string[];
  /** Hash of the primary text; the second text has its own, so adding it does not mark the card changed. */
  readonly contentHash: string;
  /**
   * The card in its second language, only when it is complete: half a translation cannot be asked or
   * graded, so the card is shown in its primary language and `check` names what is missing.
   */
  readonly translation: CardText | undefined;
}

/** A Mermaid source and the SVG rendered next to it, both as text. */
export interface Diagram {
  readonly source: string;
  readonly sourceText: string;
  readonly svg: string;
  readonly svgText: string | undefined;
}

/** A topic a module plans: captured when a topic with this path is in the model, planned otherwise. */
export interface GoalTopicRef {
  readonly path: string;
  /** The title written in the module for a topic that is only planned. */
  readonly title: string | undefined;
}

/** A `- [ ]` item of `## Exercises`. It has no id: a writer finds it by its position and text. */
export interface GoalExercise {
  /** The item's Markdown without the checkbox and, when done, without the date. */
  readonly text: string;
  /** The text without Markdown marks, for a line that shows it unrendered. */
  readonly plain: string;
  readonly done: boolean;
  /** `YYYY-MM-DD` written after a done item; an item ticked by hand may have none. */
  readonly doneOn: string | undefined;
  /** 1-based file line of the item. */
  readonly line: number;
}

export interface GoalModule {
  readonly file: string;
  /** The slug after `NN-` in the file name: it survives moving the module to another place. */
  readonly id: string;
  /** `NN` from the file name. */
  readonly order: number;
  readonly frontMatter: GoalModuleFrontMatter;
  readonly title: string | undefined;
  readonly sections: readonly Section[];
  readonly topics: readonly GoalTopicRef[];
  readonly exercises: readonly GoalExercise[];
}

export interface Goal {
  /** The folder name under `goals/`: the goal's identity. */
  readonly slug: string;
  /** Repository-relative folder, `goals/<slug>`. */
  readonly dir: string;
  readonly index: TopicDoc<GoalIndexFrontMatter>;
  /** In the order of the passport's phases, then `NN`; a module of an unknown phase comes last. */
  readonly modules: readonly GoalModule[];
}

export interface ContentModel {
  readonly topics: readonly Topic[];
  readonly cards: readonly Card[];
  readonly diagrams: readonly Diagram[];
  /** Sorted by slug; empty in a repository without `goals/`. */
  readonly goals: readonly Goal[];
}

export interface ParsedContent {
  readonly model: ContentModel;
  /** Files that could not enter the model, and why. */
  readonly findings: readonly Finding[];
}
