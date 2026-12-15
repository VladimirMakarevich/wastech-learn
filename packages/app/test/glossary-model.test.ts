import type {
  GlossaryTermMeta,
  TermKind,
  TopicMeta,
} from "@wastech-learn/core";
import { describe, expect, it } from "vitest";
import {
  NO_GLOSSARY_FILTERS,
  filterGlossary,
  glossaryOptions,
  glossaryRows,
  keepRowOrder,
  rememberedCount,
} from "../src/app/screens/glossary/glossary-model";

const term = (
  name: string,
  definitionText: string,
  kind: TermKind = "term",
  card: string | null = null,
): GlossaryTermMeta => ({
  term: name,
  kind,
  definitionHtml: `<p>${definitionText}</p>`,
  definitionText,
  card,
});

const topic = (
  path: string,
  glossary: readonly GlossaryTermMeta[] | undefined,
  status = "active",
): TopicMeta => ({
  path,
  domain: path.split("/")[0] ?? "",
  title: path,
  lang: "en",
  status,
  familiarity: "new",
  created: "2026-12-01",
  tags: [],
  related: [],
  keyIdeaHtml: "",
  summary: [],
  materialsHtml: "",
  cards: [],
  ...(glossary === undefined ? {} : { glossary }),
});

const TOPICS: readonly TopicMeta[] = [
  topic("dotnet/async", [
    term("Task", "A future value"),
    term("Żądanie", "Polish word for request"),
  ]),
  topic("arch/flow", [
    term("Demand", "Items still wanted", "term", "7k2m9xqd"),
    term("Reactive", "Streams, usually", "buzzword"),
  ]),
  topic("arch/old", [term("Legacy", "Put away")], "archived"),
  topic("arch/plain", undefined),
];

const names = (rows: ReturnType<typeof glossaryRows>): string[] =>
  rows.map((row) => row.term.term);

describe("glossary rows", () => {
  it("lists every topic with a glossary by path, archived topics left out", () => {
    expect(names(glossaryRows(TOPICS))).toEqual([
      "Demand",
      "Reactive",
      "Task",
      "Żądanie",
    ]);
  });

  it("follows the order of a scope's paths and shows a topic reached twice once", () => {
    expect(
      names(
        glossaryRows(TOPICS, [
          "dotnet/async",
          "arch/flow",
          "dotnet/async",
          "arch/plain",
          "arch/missing",
        ]),
      ),
    ).toEqual(["Task", "Żądanie", "Demand", "Reactive"]);
  });

  it("shows an archived topic when it is the one topic asked for", () => {
    expect(names(glossaryRows(TOPICS, ["arch/old"]))).toEqual(["Legacy"]);
    expect(names(glossaryRows(TOPICS, ["arch/old", "arch/flow"]))).toEqual([
      "Demand",
      "Reactive",
    ]);
  });

  it("keys a row by its topic and folded term", () => {
    expect(glossaryRows(TOPICS, ["dotnet/async"])[1]?.key).toBe(
      "dotnet/async#zadanie",
    );
  });
});

describe("a term listed twice", () => {
  it("keeps both rows with keys of their own", () => {
    const rows = glossaryRows([
      topic("arch/twice", [term("Demand", "One"), term("demand", "Two")]),
    ]);
    expect(rows.map((row) => row.key)).toEqual([
      "arch/twice#demand",
      "arch/twice#demand#1",
    ]);
  });
});

describe("glossary filters", () => {
  const rows = glossaryRows(TOPICS);

  it("matches the term or the definition without case or diacritics", () => {
    const by = (q: string) =>
      names(filterGlossary(rows, { ...NO_GLOSSARY_FILTERS, q }, "topic"));
    expect(by("zadanie")).toEqual(["Żądanie"]);
    expect(by("STREAMS")).toEqual(["Reactive"]);
    expect(by("")).toHaveLength(4);
  });

  it("narrows by domain, topic and kind", () => {
    const with_ = (filters: Partial<typeof NO_GLOSSARY_FILTERS>) =>
      names(
        filterGlossary(rows, { ...NO_GLOSSARY_FILTERS, ...filters }, "topic"),
      );
    expect(with_({ domain: "dotnet" })).toEqual(["Task", "Żądanie"]);
    expect(with_({ topic: "arch/flow" })).toEqual(["Demand", "Reactive"]);
    expect(with_({ kind: "buzzword" })).toEqual(["Reactive"]);
  });

  it("sorts alphabetically with diacritics folded", () => {
    expect(names(filterGlossary(rows, NO_GLOSSARY_FILTERS, "alpha"))).toEqual([
      "Demand",
      "Reactive",
      "Task",
      "Żądanie",
    ]);
  });

  it("offers the domains and topics that have terms", () => {
    expect(glossaryOptions(rows)).toEqual({
      domains: ["arch", "dotnet"],
      topics: [
        { path: "arch/flow", title: "arch/flow" },
        { path: "dotnet/async", title: "dotnet/async" },
      ],
    });
  });
});

describe("glossary cards", () => {
  it("keeps the shown order across a reload and puts a new term last", () => {
    const rows = glossaryRows(TOPICS);
    const shown = [rows[2], rows[0]].filter((row) => row !== undefined);
    expect(names(keepRowOrder(shown, rows))).toEqual([
      "Task",
      "Demand",
      "Reactive",
      "Żądanie",
    ]);
  });

  it("counts the terms already in review", () => {
    expect(rememberedCount(glossaryRows(TOPICS))).toBe(1);
  });
});
