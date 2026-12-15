import { describe, expect, it } from "vitest";
import {
  buildSearchIndex,
  checkContent,
  compileBundle,
  glossaryDocument,
  parseContent,
  readDocument,
  readGlossaryRows,
  termKey,
  withTermCard,
  withTerms,
  writeDocument,
  type RuleId,
} from "../src/index.js";
import { repoWith } from "./content-builders.js";

const GLOSSARY = "content/arch/flow/glossary.md";

const glossaryText = (rows: readonly string[]): string =>
  [
    "---",
    "updated: 2026-12-01",
    "---",
    "",
    "# Flow: glossary",
    "",
    "## Terms",
    "",
    "| Term | Kind | Definition | Card |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");

const repo = (rows: readonly string[]): Map<string, string> =>
  repoWith([{ id: "7k2m9xqd" }], [[GLOSSARY, glossaryText(rows)]]);

const ruleIds = async (rows: readonly string[]): Promise<RuleId[]> =>
  (await checkContent({ files: repo(rows) })).findings.map(
    (finding) => finding.ruleId,
  );

const parsed = (text: string) => {
  const document = readDocument(text);
  if (document === undefined) throw new Error("unreadable");
  return document;
};

describe("glossary: reading rows", () => {
  it("reads terms in file order with kind, definition, card and file line", () => {
    const rows = readGlossaryRows(
      [
        "| Term | Kind | Definition | Card |",
        "| --- | --- | --- | --- |",
        "| Demand | term | Items asked with `request(n)` | [7k2m9xqd](cards/7k2m9xqd.md) |",
        "| Reactive | buzzword | Streams, usually | |",
      ].join("\n"),
      10,
    );
    expect(rows.invalid).toEqual([]);
    expect(rows.terms).toEqual([
      {
        term: "Demand",
        kind: "term",
        definition: "Items asked with `request(n)`",
        card: "7k2m9xqd",
        line: 12,
      },
      {
        term: "Reactive",
        kind: "buzzword",
        definition: "Streams, usually",
        card: undefined,
        line: 13,
      },
    ]);
  });

  it("reports a row it cannot read with the cell at fault instead of dropping it", () => {
    const rows = readGlossaryRows(
      [
        "| Term | Kind | Definition | Card |",
        "| --- | --- | --- | --- |",
        "| | term | No term | |",
        "| Demand | concept | Unknown kind | |",
        "| Window | term | | |",
        "| Buffer | term | A queue | see card |",
      ].join("\n"),
    );
    expect(rows.terms).toEqual([]);
    expect(rows.invalid).toEqual([
      { line: 3, reason: "term" },
      { line: 4, reason: "kind" },
      { line: 5, reason: "definition" },
      { line: 6, reason: "card" },
    ]);
  });

  it("treats case and diacritics as the same term", () => {
    expect(termKey("Backpressure")).toBe(termKey(" backpressure "));
    expect(termKey("Żądanie")).toBe(termKey("zadanie"));
  });
});

describe("glossary: writing", () => {
  it("writes a new glossary that reads back as the same terms", () => {
    const text = writeDocument(
      glossaryDocument({
        title: "Flow: glossary",
        updated: "2026-12-01",
        terms: [
          { term: "Demand", kind: "term", definition: "Items | asked" },
          { term: "Hype", kind: "buzzword", definition: "Anything" },
        ],
      }),
    );
    expect(text).toBe(
      glossaryText([
        "| Demand | term | Items \\| asked | |",
        "| Hype | buzzword | Anything | |",
      ]),
    );
    const terms = readGlossaryRows(text).terms;
    expect(terms.map((term) => [term.term, term.definition])).toEqual([
      ["Demand", "Items | asked"],
      ["Hype", "Anything"],
    ]);
  });

  it("appends new terms, rewrites a known one in place and keeps its card", () => {
    const document = parsed(
      glossaryText([
        "| Demand | term | Old | [7k2m9xqd](cards/7k2m9xqd.md) |",
        "| Buffer | term | A queue | |",
      ]),
    );
    const merged = withTerms(
      document,
      [
        { term: "demand", kind: "term", definition: "New" },
        { term: "Buffer", kind: "term", definition: "A queue" },
        { term: "Window", kind: "term", definition: "Bytes in flight" },
        { term: "window", kind: "term", definition: "Twice in one call" },
      ],
      "2026-12-15",
    );
    expect(merged.added).toEqual(["Window"]);
    expect(merged.updated).toEqual(["demand"]);
    expect(merged.unchanged).toEqual(["Buffer"]);
    expect(writeDocument(merged.document)).toBe(
      glossaryText([
        "| demand | term | New | [7k2m9xqd](cards/7k2m9xqd.md) |",
        "| Buffer | term | A queue | |",
        "| Window | term | Bytes in flight | |",
      ]).replace("2026-12-01", "2026-12-15"),
    );
  });

  it("leaves the document untouched when nothing changes", () => {
    const document = parsed(glossaryText(["| Buffer | term | A queue | |"]));
    const merged = withTerms(
      document,
      [{ term: "Buffer", kind: "term", definition: "A queue" }],
      "2026-12-15",
    );
    expect(merged.document).toBe(document);
  });

  it("links a card from a term's row and refuses a term the table lacks", () => {
    const document = parsed(glossaryText(["| Buffer | term | A queue | |"]));
    const linked = withTermCard(document, "buffer", "7k2m9xqd", "2026-12-15");
    expect(linked && writeDocument(linked)).toContain(
      "| Buffer | term | A queue | [7k2m9xqd](cards/7k2m9xqd.md) |",
    );
    expect(
      withTermCard(document, "Window", "7k2m9xqd", "2026-12-15"),
    ).toBeUndefined();
  });
});

describe("glossary: model, check, bundle and search", () => {
  it("parses a topic without a glossary without a finding", async () => {
    const { model, findings } = await parseContent(repoWith([]));
    expect(findings).toEqual([]);
    expect(model.topics[0]?.glossary).toBeUndefined();
  });

  it("passes a well-formed glossary", async () => {
    expect(
      await ruleIds([
        "| Demand | term | Items asked | [7k2m9xqd](cards/7k2m9xqd.md) |",
        "| Hype | buzzword | Anything | |",
      ]),
    ).toEqual([]);
  });

  it("flags an unreadable row, a repeated term and a card outside the topic", async () => {
    const { findings } = await checkContent({
      files: repo([
        "| Demand | concept | Items | |",
        "| Buffer | term | A queue | |",
        "| BUFFER | term | Again | |",
        "| Window | term | Bytes | [9q8w7e6r](cards/9q8w7e6r.md) |",
      ]),
    });
    expect(
      findings.map((finding) => [finding.ruleId, finding.line, finding.params]),
    ).toEqual([
      ["term-row-invalid", 11, { cell: "Kind" }],
      ["term-duplicate", 13, { line: 12 }],
      ["term-card-unknown", 14, { id: "9q8w7e6r" }],
    ]);
  });

  it("warns about a definition over 30 words", async () => {
    const long = Array.from({ length: 31 }, (_, i) => `w${String(i)}`).join(
      " ",
    );
    const result = await checkContent({
      files: repo([`| Demand | term | ${long} | |`]),
    });
    expect(result.findings.map((finding) => finding.ruleId)).toEqual([
      "term-definition-long",
    ]);
    expect(result.errorCount).toBe(0);
  });

  it("puts terms into the topic's bundle entry only when the topic has a glossary", async () => {
    const files = repo([
      "| Demand | term | Items asked with *request* | [7k2m9xqd](cards/7k2m9xqd.md) |",
    ]);
    const { model } = await parseContent(files);
    const bundle = await compileBundle(model, files, {
      builtAt: new Date("2026-12-15T00:00:00Z"),
    });
    expect(bundle.topics[0]?.glossary).toEqual([
      {
        term: "Demand",
        kind: "term",
        definitionHtml: "<p>Items asked with <em>request</em></p>",
        definitionText: "Items asked with request",
        card: "7k2m9xqd",
      },
    ]);
    const without = repoWith([]);
    const plain = await compileBundle(
      (await parseContent(without)).model,
      without,
      { builtAt: new Date("2026-12-15T00:00:00Z") },
    );
    expect(plain.topics[0] && "glossary" in plain.topics[0]).toBe(false);
  });

  it("indexes a glossary that lists a term twice instead of failing", async () => {
    const { model } = await parseContent(
      repo(["| Demand | term | Asked | |", "| demand | term | Again | |"]),
    );
    expect(
      buildSearchIndex(model).search("demand", { kinds: ["term"] }),
    ).toHaveLength(2);
  });

  it("finds a term by its definition and filters hits by kind", async () => {
    const { model } = await parseContent(
      repo(["| Demand | term | Items the consumer requested | |"]),
    );
    const index = buildSearchIndex(model);
    const hits = index.search("requested", { kinds: ["term"] });
    expect(hits.map((hit) => [hit.kind, hit.id, hit.topic])).toEqual([
      ["term", "Demand", "arch/flow"],
    ]);
    expect(index.search("requested", { kinds: ["card"] })).toEqual([]);
  });
});
