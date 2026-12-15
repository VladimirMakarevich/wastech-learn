import type { List } from "mdast";
import { toString } from "mdast-util-to-string";
import type {
  Card,
  ContentModel,
  Goal,
  GoalModule,
  Topic,
  TopicDoc,
} from "../model.js";
import { goalFallbackInput, goalFallbacks } from "../goal-fallbacks.js";
import type { ContentFiles } from "../parse/content.js";
import { parseMarkdown } from "../parse/markdown.js";
import { promptMarkdown } from "../study/prompt.js";
import { findSection } from "../parse/sections.js";
import { RUBRIC_REQUIRED_MARK } from "../check/limits.js";
import { readGlossaryRows } from "../serialize/glossary.js";
import { GLOSSARY_SECTION } from "../template.js";
import {
  codeLanguages,
  createMarkdownRenderer,
  type MarkdownRenderer,
} from "./render.js";
import type {
  CardEntry,
  ContentBundle,
  DomainMeta,
  GlossaryTermMeta,
  GoalMeta,
  GoalModuleMeta,
  RubricItem,
  TopicMeta,
} from "./types.js";

export interface CompileOptions {
  /** When the bundle was built; passed in, so two builds of the same content are byte-identical. */
  readonly builtAt: Date;
}

const sectionHtml = (
  renderer: MarkdownRenderer,
  doc: Pick<TopicDoc<unknown>, "file" | "sections">,
  name: string,
): string => {
  const section = findSection(doc.sections, name);
  return section === undefined
    ? ""
    : renderer.render(section.markdown, doc.file);
};

const rubricItems = (
  renderer: MarkdownRenderer,
  card: Card,
): readonly RubricItem[] => {
  const rubric = findSection(card.sections, "Rubric");
  if (rubric === undefined) return [];
  const lists = parseMarkdown(rubric.markdown).children.filter(
    (node): node is List => node.type === "list",
  );
  return lists.flatMap((list) =>
    list.children.map((item) => {
      const start = item.children[0]?.position?.start.offset ?? 0;
      const end = item.children.at(-1)?.position?.end.offset ?? start;
      const source = rubric.markdown.slice(start, end).trim();
      const required = source.startsWith(RUBRIC_REQUIRED_MARK);
      const text = required
        ? source.slice(RUBRIC_REQUIRED_MARK.length).trim()
        : source;
      return { required, html: renderer.render(text, card.file) };
    }),
  );
};

const glossaryTerms = (
  renderer: MarkdownRenderer,
  topic: Topic,
): readonly GlossaryTermMeta[] | undefined => {
  const glossary = topic.glossary;
  if (glossary === undefined) return undefined;
  const section = findSection(glossary.sections, GLOSSARY_SECTION);
  const { terms } = readGlossaryRows(section?.markdown ?? "");
  return terms.map((term) => ({
    term: term.term,
    kind: term.kind,
    definitionHtml: renderer.render(term.definition, glossary.file),
    definitionText: toString(parseMarkdown(term.definition))
      .replace(/\s+/g, " ")
      .trim(),
    card: term.card ?? null,
  }));
};

const topicMeta = (
  renderer: MarkdownRenderer,
  topic: Topic,
  cards: readonly Card[],
): TopicMeta => {
  const { frontMatter } = topic.index;
  const glossary = glossaryTerms(renderer, topic);
  return {
    path: topic.path,
    domain: topic.domain,
    title: frontMatter.title,
    lang: frontMatter.lang,
    status: frontMatter.status,
    familiarity: frontMatter.familiarity,
    created: frontMatter.created,
    tags: frontMatter.tags ?? [],
    related: frontMatter.related ?? [],
    keyIdeaHtml: sectionHtml(renderer, topic.index, "Key idea"),
    summary:
      topic.summary?.sections.map((section) => ({
        name: section.name,
        html: renderer.render(
          section.markdown,
          topic.summary?.file ?? topic.index.file,
        ),
      })) ?? [],
    materialsHtml:
      topic.materials === undefined
        ? ""
        : sectionHtml(renderer, topic.materials, "Materials"),
    cards: cards
      .filter((card) => card.topic === topic.path)
      .map((card) => card.id)
      .sort(),
    ...(glossary === undefined ? {} : { glossary }),
  };
};

const cardEntry = (renderer: MarkdownRenderer, card: Card): CardEntry => {
  const { frontMatter } = card;
  return {
    id: card.id,
    topic: card.topic,
    domain: card.domain,
    type: frontMatter.type,
    status: frontMatter.status,
    bloom: frontMatter.bloom,
    grading: frontMatter.grading,
    idea: frontMatter.idea ?? null,
    tags: frontMatter.tags ?? [],
    created: frontMatter.created,
    lang: card.lang,
    langPair: frontMatter.langPair ?? null,
    title: card.title ?? card.id,
    variants: card.variants,
    file: card.file,
    questionHtml: renderer.render(card.question.markdown, card.file),
    reverseHtml: card.variants.includes("rev")
      ? renderer.render(promptMarkdown(card, "rev"), card.file)
      : null,
    answerHtml: renderer.render(card.answer.markdown, card.file),
    rubric: rubricItems(renderer, card),
    explanationHtml: sectionHtml(renderer, card, "Explanation"),
    sourcesHtml: sectionHtml(renderer, card, "Sources"),
    contentHash: card.contentHash,
  };
};

const goalModuleMeta = (
  renderer: MarkdownRenderer,
  module: GoalModule,
  topicTitles: ReadonlyMap<string, string>,
): GoalModuleMeta => ({
  id: module.id,
  order: module.order,
  phase: module.frontMatter.phase,
  status: module.frontMatter.status,
  title: module.title ?? module.id,
  outcomeHtml: sectionHtml(renderer, module, "Outcome"),
  topics: module.topics.map((topic) => {
    const captured = topicTitles.get(topic.path);
    return {
      path: topic.path,
      captured: captured !== undefined,
      title: captured ?? topic.title ?? null,
    };
  }),
  exercises: module.exercises.map((exercise) => ({
    text: exercise.text,
    plain: exercise.plain,
    html: renderer.render(exercise.text, module.file),
    done: exercise.done,
    doneOn: exercise.doneOn ?? null,
  })),
  file: module.file,
});

const goalMeta = (
  renderer: MarkdownRenderer,
  goal: Goal,
  topicTitles: ReadonlyMap<string, string>,
  focus: string | undefined,
): GoalMeta => {
  const { frontMatter } = goal.index;
  return {
    slug: goal.slug,
    title: frontMatter.title,
    lang: frontMatter.lang,
    status: frontMatter.status,
    focus: goal.slug === focus,
    created: frontMatter.created,
    horizon: frontMatter.horizon ?? null,
    origin: frontMatter.origin,
    phases: frontMatter.phases.map((phase) => ({
      id: phase.id,
      title: phase.title,
      parallel: phase.parallel === true,
    })),
    whyHtml: sectionHtml(renderer, goal.index, "Why"),
    readyWhenHtml: sectionHtml(renderer, goal.index, "Ready when"),
    rhythmHtml: sectionHtml(renderer, goal.index, "Rhythm"),
    modules: goal.modules.map((module) =>
      goalModuleMeta(renderer, module, topicTitles),
    ),
    file: goal.index.file,
  };
};

/**
 * Compiles the content model into the bundle the app reads. Pure apart from the highlighter it creates:
 * the same model, files and `builtAt` always give the same bundle.
 */
export const compileBundle = async (
  model: ContentModel,
  files: ContentFiles,
  options: CompileOptions,
): Promise<ContentBundle> => {
  const markdown = [
    ...model.cards.flatMap((card) =>
      card.sections.map((section) => section.markdown),
    ),
    ...model.topics.flatMap((topic) =>
      [topic.index, topic.summary, topic.materials, topic.glossary].flatMap(
        (doc) => doc?.sections.map((s) => s.markdown) ?? [],
      ),
    ),
    ...model.goals.flatMap((goal) =>
      [goal.index, ...goal.modules].flatMap((doc) =>
        doc.sections.map((section) => section.markdown),
      ),
    ),
  ];
  const renderer = await createMarkdownRenderer(files, codeLanguages(markdown));
  const topics = [...model.topics].sort((a, b) =>
    a.path.localeCompare(b.path, "en"),
  );
  const cards = [...model.cards].sort(
    (a, b) =>
      a.id.localeCompare(b.id, "en") || a.file.localeCompare(b.file, "en"),
  );
  const domains: DomainMeta[] = [
    ...new Set(topics.map((topic) => topic.domain)),
  ]
    .sort()
    .map((id) => ({
      id,
      topics: topics
        .filter((topic) => topic.domain === id)
        .map((topic) => topic.path),
    }));
  const topicMetas = topics.map((topic) => topicMeta(renderer, topic, cards));
  const cardEntries = cards.map((card) => cardEntry(renderer, card));
  // Captured means "a topic with this path is in the content", so a planned topic turns captured as soon
  // as it is written, without anyone editing the goal.
  const topicTitles = new Map(
    topics.map((topic) => [topic.path, topic.index.frontMatter.title]),
  );
  // The model already holds goals in slug order; keeping it means "the first goal by slug" names the
  // same goal in the model, the bundle and every rule that picks one.
  const { focus } = goalFallbacks(model.goals.map(goalFallbackInput));
  const goals = model.goals.map((goal) =>
    goalMeta(renderer, goal, topicTitles, focus),
  );
  return {
    version: 1,
    builtAt: options.builtAt.toISOString(),
    domains,
    topics: topicMetas,
    cards: cardEntries,
    assets: renderer.assets(),
    ...(goals.length === 0 ? {} : { goals }),
  };
};
