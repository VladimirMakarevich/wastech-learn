import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isLearnError, readGlossaryRows } from "@wastech-learn/core";
import { seededRng } from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import {
  buildBundle,
  checkRepository,
  classifyPath,
  deleteCard,
  openWorkspace,
  readSource,
  rememberTerm,
  restoreCard,
  saveSource,
  saveTerms,
  updateCard,
  type Workspace,
} from "../src/index.js";
import { goldenRemote } from "./git-repo.js";
import { glossaryCopy, goldenCopy } from "./helpers.js";

const TOPIC = "architecture/backpressure";
const GLOSSARY = `content/${TOPIC}/glossary.md`;
const PLAIN = "dotnet/async-await";

const workspaceOn = (root: string): Workspace =>
  openWorkspace({
    root,
    // Late evening in Warsaw is already the next day there: the date must follow the config's zone.
    now: () => new Date("2026-12-14T23:30:00.000Z"),
    random: seededRng(11),
  });

const read = (root: string, path: string): Promise<string> =>
  readFile(join(root, path), "utf8");

const termsOf = async (root: string, path: string) =>
  readGlossaryRows(await read(root, path)).terms.map((term) => [
    term.term,
    term.kind,
    term.definition,
    term.card,
  ]);

describe("the glossary fixture", () => {
  it("passes check and reaches the bundle on the topics that have one", async () => {
    const root = await glossaryCopy();
    const result = await checkRepository(root);
    expect(result.findings).toEqual([]);
    const build = await buildBundle(root, new Date("2026-12-15T00:00:00Z"));
    if (!build.ok) throw new Error("build failed");
    const topics = new Map(
      build.bundle.topics.map((topic) => [topic.path, topic.glossary]),
    );
    expect(topics.get(TOPIC)?.map((term) => term.term)).toEqual([
      "Backpressure",
      "Demand",
      "Bounded buffer",
      "Reactive",
    ]);
    expect(topics.get("lang-pl/w-restauracji")).toBeUndefined();
  });

  it("is synced as a file of its topic", () => {
    expect(classifyPath(GLOSSARY)).toEqual({ area: "topic", topic: TOPIC });
  });
});

describe("saving terms", () => {
  it("creates the glossary with a title in the topic's language", async () => {
    const root = await goldenCopy();
    const outcome = await saveTerms(workspaceOn(root), {
      topic: PLAIN,
      terms: [
        { term: "Task", kind: "term", definition: "Обещание результата" },
        { term: "task", kind: "term", definition: "Повтор в том же вызове" },
        { term: "Async all the way", kind: "buzzword", definition: "Лозунг" },
      ],
      requestId: "r1",
    });
    expect(outcome.status).toBe("written");
    expect(outcome.result.added).toEqual(["Task", "Async all the way"]);
    const text = await read(root, `content/${PLAIN}/glossary.md`);
    expect(text).toContain("updated: 2026-12-15");
    expect(text).toContain("# Async/await в .NET: глоссарий");
    expect(await termsOf(root, `content/${PLAIN}/glossary.md`)).toEqual([
      ["Task", "term", "Обещание результата", undefined],
      ["Async all the way", "buzzword", "Лозунг", undefined],
    ]);
    expect((await checkRepository(root)).findings).toEqual([]);
  });

  it("appends new terms, updates a known one, keeps its card and names other topics with the term", async () => {
    const root = await glossaryCopy();
    const outcome = await saveTerms(workspaceOn(root), {
      topic: TOPIC,
      terms: [
        { term: "backpressure", kind: "term", definition: "Flow control" },
        { term: "Task", kind: "term", definition: "A future value" },
      ],
      requestId: "r2",
    });
    expect(outcome.result).toMatchObject({
      added: ["Task"],
      updated: ["backpressure"],
      unchanged: [],
      elsewhere: [{ term: "Task", topic: PLAIN }],
    });
    expect((await termsOf(root, GLOSSARY))[0]).toEqual([
      "backpressure",
      "term",
      "Flow control",
      "0d1gjcys",
    ]);
    expect((await termsOf(root, GLOSSARY)).at(-1)?.[0]).toBe("Task");
  });

  it("leaves the file untouched when every term is already there", async () => {
    const root = await glossaryCopy();
    const before = await read(root, GLOSSARY);
    const outcome = await saveTerms(workspaceOn(root), {
      topic: TOPIC,
      terms: [
        {
          term: "Demand",
          kind: "term",
          definition:
            "How many items the consumer asked for with `request(n)` and can still take",
        },
      ],
      requestId: "r3",
    });
    expect(outcome.result.unchanged).toEqual(["Demand"]);
    expect(await read(root, GLOSSARY)).toBe(before);
  });

  it("writes nothing on a dry run and refuses an unreadable file", async () => {
    const root = await glossaryCopy();
    const workspace = workspaceOn(root);
    const before = await read(root, GLOSSARY);
    const dry = await saveTerms(workspace, {
      topic: TOPIC,
      terms: [{ term: "Window", kind: "term", definition: "Bytes in flight" }],
      dryRun: true,
    });
    expect(dry.status).toBe("dry-run");
    expect(await read(root, GLOSSARY)).toBe(before);
    await writeFile(join(root, GLOSSARY), "| Term |\n");
    workspace.invalidate();
    const blocked = await saveTerms(workspace, {
      topic: TOPIC,
      terms: [{ term: "Window", kind: "term", definition: "Bytes in flight" }],
      requestId: "r4",
    });
    expect(blocked.status).toBe("blocked");
    expect(await read(root, GLOSSARY)).toBe("| Term |\n");
  });
});

describe("remembering a term", () => {
  it("writes a two-way card, its link in the passport and its id in the term's row at once", async () => {
    const root = await glossaryCopy();
    const outcome = await rememberTerm(workspaceOn(root), {
      topic: TOPIC,
      term: "demand",
      origin: "manual",
      requestId: "r5",
    });
    expect(outcome.status).toBe("written");
    const { id } = outcome.result;
    const card = await read(root, `content/${TOPIC}/cards/${id}.md`);
    expect(card).toContain("type: reversed");
    expect(card).toContain("status: active");
    expect(card).toContain("origin: manual");
    expect(card).toContain("[Backpressure] Demand");
    expect(card).toContain("](../glossary.md#terms)");
    expect(await read(root, `content/${TOPIC}/index.md`)).toContain(
      `- [Demand](cards/${id}.md)`,
    );
    expect((await termsOf(root, GLOSSARY))[1]?.[3]).toBe(id);
    expect((await checkRepository(root)).findings).toEqual([]);
  });

  it("refuses a term that already has a card or is not in the glossary", async () => {
    const root = await glossaryCopy();
    const workspace = workspaceOn(root);
    const attempt = (term: string) =>
      rememberTerm(workspace, {
        topic: TOPIC,
        term,
        origin: "manual",
        requestId: `remember-${term}`,
      }).catch((error: unknown) => (isLearnError(error) ? error.code : error));
    expect(await attempt("Backpressure")).toBe("term-has-card");
    expect(await attempt("Window")).toBe("term-not-found");
    await rm(join(root, GLOSSARY));
    workspace.invalidate();
    expect(await attempt("Demand")).toBe("term-not-found");
  });
});

describe("editing the glossary as text", () => {
  it("saves an edit with today's date like a materials file", async () => {
    const root = await glossaryCopy();
    const workspace = workspaceOn(root);
    const source = await readSource(workspace, GLOSSARY);
    const outcome = await saveSource(workspace, {
      path: GLOSSARY,
      version: source.version,
      text: source.text.replace("| Reactive |", "| Reactive programming |"),
    });
    expect(outcome.status).toBe("written");
    const text = await read(root, GLOSSARY);
    expect(text).toContain("| Reactive programming |");
    expect(text).toContain("updated: 2026-12-15");
  });
});

describe("a term follows its card", () => {
  it("loses the link when the card is deleted, in the same write", async () => {
    const root = await glossaryCopy();
    const outcome = await deleteCard(workspaceOn(root), "0d1gjcys");
    expect(outcome.status).toBe("written");
    expect((await termsOf(root, GLOSSARY))[0]).toEqual([
      "Backpressure",
      "term",
      "A consumer's signal to the producer to slow down when its buffer fills up",
      undefined,
    ]);
    expect((await checkRepository(root)).findings).toEqual([]);
  });

  it("moves to the successor when the card's meaning changes", async () => {
    const root = await glossaryCopy();
    const outcome = await updateCard(workspaceOn(root), {
      id: "0d1gjcys",
      fields: { answer: "So the producer never outruns the consumer." },
      meaningChanged: true,
      requestId: "m1",
    });
    expect(outcome.status).toBe("written");
    expect((await termsOf(root, GLOSSARY))[0]?.[3]).toBe(outcome.result.id);
    expect(outcome.result.id).not.toBe("0d1gjcys");
  });

  it("gets the link back when the deletion is undone before a commit", async () => {
    const { root } = await goldenRemote(glossaryCopy);
    const workspace = workspaceOn(root);
    const before = await read(root, GLOSSARY);
    expect((await deleteCard(workspace, "0d1gjcys")).status).toBe("written");
    expect((await restoreCard(workspace, "0d1gjcys")).status).toBe("written");
    expect(await read(root, GLOSSARY)).toBe(before);
    expect((await termsOf(root, GLOSSARY))[0]?.[3]).toBe("0d1gjcys");
  });
});
