import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { get, glossaryCopy, goldenCopy, post, serverOver } from "./helpers.js";

const TOPIC = "architecture/backpressure";
const GLOSSARY = `content/${TOPIC}/glossary.md`;
const REMEMBER = `/api/topics/${TOPIC}/terms/remember`;

const read = (root: string, path: string): Promise<string> =>
  readFile(join(root, path), "utf8");

const source = (path: string) => `/api/source?path=${encodeURIComponent(path)}`;

describe("POST /api/topics/:domain/:topic/terms/remember", () => {
  it("writes a card for the term and links it from the glossary", async () => {
    const root = await glossaryCopy();
    const { server } = await serverOver(root);
    const answer = await post(
      server,
      REMEMBER,
      JSON.stringify({ term: "demand" }),
    );
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ status: "written" });
    const row = (await read(root, GLOSSARY))
      .split("\n")
      .find((line) => line.startsWith("| Demand |"));
    const id = /\[([0-9a-z]{8})\]\(cards\//.exec(row ?? "")?.[1];
    expect(id).toBeDefined();
    expect(await read(root, `content/${TOPIC}/cards/${id ?? ""}.md`)).toContain(
      "origin: manual",
    );
  });

  it("answers 409 for a term with a card and 404 for an unknown term or a topic without a glossary", async () => {
    const root = await glossaryCopy();
    const { server } = await serverOver(root);
    const has = await post(
      server,
      REMEMBER,
      JSON.stringify({ term: "Backpressure" }),
    );
    expect([has.status, await has.json()]).toEqual([
      409,
      { code: "term-has-card" },
    ]);
    const missing = await post(
      server,
      REMEMBER,
      JSON.stringify({ term: "Window" }),
    );
    expect([missing.status, await missing.json()]).toEqual([
      404,
      { code: "term-not-found" },
    ]);
    const plain = await post(
      server,
      "/api/topics/lang-pl/w-restauracji/terms/remember",
      JSON.stringify({ term: "rachunek" }),
    );
    expect([plain.status, await plain.json()]).toEqual([
      404,
      { code: "topic-not-found" },
    ]);
    const invalid = await post(server, REMEMBER, JSON.stringify({ term: "" }));
    expect(invalid.status).toBe(400);
  });
});

describe("GET /api/source for a glossary", () => {
  it("opens a glossary the bundle shows and nothing for a topic without one", async () => {
    const { server } = await serverOver(await glossaryCopy());
    expect((await get(server, source(GLOSSARY))).status).toBe(200);
    const { server: plain } = await serverOver(await goldenCopy());
    expect((await get(plain, source(GLOSSARY))).status).toBe(404);
  });
});
