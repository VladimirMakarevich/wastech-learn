import {
  foldDiacritics,
  type GlossaryTermMeta,
  type TermKind,
  type TopicMeta,
} from "@wastech-learn/core";

/** One term on the glossary screen, with the topic it belongs to. */
export interface GlossaryRow {
  /** `<topic path>#<folded term>`: stable across reloads, so the place in the cards is kept. */
  readonly key: string;
  readonly topic: string;
  readonly topicTitle: string;
  readonly domain: string;
  /** The topic's language: definitions are written in it. */
  readonly lang: string;
  readonly term: GlossaryTermMeta;
}

export type GlossaryOrder = "topic" | "alpha";
export type GlossaryView = "list" | "cards";
/** What the front of a card shows: the term, or the definition to name the term from. */
export type GlossaryDirection = "term" | "definition";

export interface GlossaryFilters {
  readonly q: string;
  readonly domain: string;
  readonly topic: string;
  readonly kind: "" | TermKind;
}

export const NO_GLOSSARY_FILTERS: GlossaryFilters = {
  q: "",
  domain: "",
  topic: "",
  kind: "",
};

const rowsOf = (topic: TopicMeta): readonly GlossaryRow[] => {
  // A term listed twice (a `check` error) still gets keys of its own, so the screen keeps both rows apart.
  const seen = new Map<string, number>();
  return (topic.glossary ?? []).map((term) => {
    const folded = foldDiacritics(term.term.trim());
    const repeat = seen.get(folded) ?? 0;
    seen.set(folded, repeat + 1);
    return {
      key: `${topic.path}#${folded}${repeat === 0 ? "" : `#${String(repeat)}`}`,
      topic: topic.path,
      topicTitle: topic.title,
      domain: topic.domain,
      lang: topic.lang,
      term,
    };
  });
};

/**
 * The terms of a scope in learning order: the given topic paths in their order, a term of a topic reached
 * twice shown once. Without paths, every topic with a glossary by path. An archived topic was put away,
 * so it adds nothing unless it is the one topic asked for.
 */
export const glossaryRows = (
  topics: readonly TopicMeta[],
  paths?: readonly string[],
): readonly GlossaryRow[] => {
  if (paths === undefined)
    return [...topics]
      .filter((topic) => topic.status !== "archived")
      .sort((a, b) => a.path.localeCompare(b.path, "en"))
      .flatMap(rowsOf);
  const byPath = new Map(topics.map((topic) => [topic.path, topic]));
  const seen = new Set<string>();
  return paths.flatMap((path) => {
    const topic = byPath.get(path);
    if (topic === undefined) return [];
    if (topic.status === "archived" && paths.length > 1) return [];
    if (seen.has(path)) return [];
    seen.add(path);
    return rowsOf(topic);
  });
};

/** Domains and topics that have terms, for the filters. */
export const glossaryOptions = (
  rows: readonly GlossaryRow[],
): {
  readonly domains: readonly string[];
  readonly topics: readonly { readonly path: string; readonly title: string }[];
} => {
  const topics = new Map<string, string>();
  for (const row of rows) topics.set(row.topic, row.topicTitle);
  return {
    domains: [...new Set(rows.map((row) => row.domain))].sort(),
    topics: [...topics].map(([path, title]) => ({ path, title })),
  };
};

/**
 * The rows the filters leave, in the chosen order. The query matches the term or its definition, case and
 * diacritics aside, so a Polish word typed without them still finds its term.
 */
export const filterGlossary = (
  rows: readonly GlossaryRow[],
  filters: GlossaryFilters,
  order: GlossaryOrder,
): readonly GlossaryRow[] => {
  const query = foldDiacritics(filters.q.trim());
  const kept = rows.filter(
    (row) =>
      (filters.domain === "" || row.domain === filters.domain) &&
      (filters.topic === "" || row.topic === filters.topic) &&
      (filters.kind === "" || row.term.kind === filters.kind) &&
      (query === "" ||
        foldDiacritics(`${row.term.term} ${row.term.definitionText}`).includes(
          query,
        )),
  );
  return order === "topic"
    ? kept
    : [...kept].sort(
        (a, b) =>
          foldDiacritics(a.term.term).localeCompare(
            foldDiacritics(b.term.term),
            "en",
          ) || a.topic.localeCompare(b.topic, "en"),
      );
};

/**
 * The rows in the order a reader already sees: those still there keep their place with the content as it
 * is now, and a term added meanwhile comes last.
 */
export const keepRowOrder = (
  shown: readonly GlossaryRow[],
  rows: readonly GlossaryRow[],
): readonly GlossaryRow[] => {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const kept = shown.flatMap((row) => {
    const fresh = byKey.get(row.key);
    return fresh === undefined ? [] : [fresh];
  });
  const keptKeys = new Set(kept.map((row) => row.key));
  return [...kept, ...rows.filter((row) => !keptKeys.has(row.key))];
};

/** How many terms already have a card, for the line under the title. */
export const rememberedCount = (rows: readonly GlossaryRow[]): number =>
  rows.filter((row) => row.term.card !== null).length;
