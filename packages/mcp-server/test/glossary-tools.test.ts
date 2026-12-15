import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  connect,
  glossaryCopy,
  snapshotTree,
  withoutRequests,
} from "./helpers.js";

const TOPIC = "architecture/backpressure";
const GLOSSARY = `content/${TOPIC}/glossary.md`;

const read = (root: string, path: string): Promise<string> =>
  readFile(join(root, path), "utf8");

const window = {
  term: "Window",
  kind: "term",
  definition: "How many items may be in flight",
};

describe("save_terms", () => {
  it("appends terms, reports the same term elsewhere and repeats the first answer for a retry", async () => {
    const root = await glossaryCopy();
    const session = await connect(root);
    const call = () =>
      session.call("save_terms", {
        topic: TOPIC,
        terms: [window, { term: "Task", definition: "A future value" }],
        requestId: "t-1",
      });
    const first = await call();
    expect(first.body).toMatchObject({
      status: "written",
      path: GLOSSARY,
      added: ["Window", "Task"],
      elsewhere: [{ term: "Task", topic: "dotnet/async-await" }],
      errors: 0,
    });
    const after = await read(root, GLOSSARY);
    expect(after).toContain(
      "| Window | term | How many items may be in flight | |",
    );
    expect(after).toContain("| Task | term | A future value | |");
    expect((await call()).body).toEqual(first.body);
    expect(await read(root, GLOSSARY)).toBe(after);
  });

  it("writes nothing on a dry run and rejects an unknown kind", async () => {
    const root = await glossaryCopy();
    const session = await connect(root);
    const before = withoutRequests(await snapshotTree(root));
    const dry = await session.call("save_terms", {
      topic: TOPIC,
      terms: [window],
      dryRun: true,
    });
    expect(dry.body).toMatchObject({ status: "dry-run", added: ["Window"] });
    const invalid = await session.call("save_terms", {
      topic: TOPIC,
      terms: [{ ...window, kind: "concept" }],
      requestId: "t-2",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.body).toMatchObject({ code: "INPUT_INVALID" });
    expect(withoutRequests(await snapshotTree(root))).toEqual(before);
  });

  it("refuses a topic that does not exist", async () => {
    const session = await connect(await glossaryCopy());
    const result = await session.call("save_terms", {
      topic: "architecture/nowhere",
      terms: [window],
      requestId: "t-3",
    });
    expect(result.body).toMatchObject({ code: "TOPIC_NOT_FOUND" });
  });
});

describe("remember_term", () => {
  it("writes a reversed card and links it from the term", async () => {
    const root = await glossaryCopy();
    const session = await connect(root);
    const result = await session.call("remember_term", {
      topic: TOPIC,
      term: "Bounded buffer",
      requestId: "m-1",
    });
    expect(result.body).toMatchObject({ status: "written", errors: 0 });
    const { id } = result.body as { id: string };
    expect(await read(root, `content/${TOPIC}/cards/${id}.md`)).toContain(
      "origin: claude-code",
    );
    expect(await read(root, GLOSSARY)).toContain(`| Bounded buffer | term |`);
    expect(await read(root, GLOSSARY)).toContain(`[${id}](cards/${id}.md) |`);
  });

  it("names a term that already has a card or is missing", async () => {
    const session = await connect(await glossaryCopy());
    const has = await session.call("remember_term", {
      topic: TOPIC,
      term: "Backpressure",
      requestId: "m-2",
    });
    expect(has.body).toMatchObject({ code: "TERM_HAS_CARD" });
    const missing = await session.call("remember_term", {
      topic: TOPIC,
      term: "Window",
      requestId: "m-3",
    });
    expect(missing.body).toMatchObject({ code: "TERM_NOT_FOUND" });
  });
});

describe("search with terms", () => {
  it("finds a term by its definition and keeps cards apart with the kind filter", async () => {
    const session = await connect(await glossaryCopy());
    const terms = await session.call("search", {
      query: "dropped",
      kind: "term",
    });
    expect(terms.body).toMatchObject({
      hits: [{ kind: "term", id: "Bounded buffer", topic: TOPIC }],
    });
    const cards = await session.call("search", {
      query: "dropped",
      kind: "card",
    });
    expect(
      (cards.body as { hits: { kind: string }[] }).hits.every(
        (hit) => hit.kind === "card",
      ),
    ).toBe(true);
  });
});
