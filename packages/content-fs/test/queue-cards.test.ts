import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseContent, type ContentModel } from "@wastech-learn/core";
import { bundleQueueCards } from "@wastech-learn/session";
import type { QueueCard } from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import { buildBundle, loadContentFiles, toQueueCards } from "../src/index.js";
import { GOLDEN, goalsCopy, goldenCopy } from "./helpers.js";

describe("review items of the golden sample", () => {
  it("come in the same order from the bundle as from the model, so the app and the chat quiz agree", async () => {
    const { model } = await parseContent(await loadContentFiles(GOLDEN));
    const build = await buildBundle(
      GOLDEN,
      new Date("2026-11-26T00:00:00.000Z"),
    );
    if (!build.ok) throw new Error("golden has findings");
    const fromModel = toQueueCards(model);
    expect(fromModel.length).toBeGreaterThan(30);
    expect(bundleQueueCards(build.bundle)).toEqual(fromModel);
  }, 30_000);
});

describe("an archived topic", () => {
  it("gives no review items to either queue, and both still agree", async () => {
    const root = await goldenCopy();
    const index = join(root, "content/dotnet/async-await/index.md");
    await writeFile(
      index,
      (await readFile(index, "utf8")).replace(
        /^status: active$/m,
        "status: archived",
      ),
    );
    const { model } = await parseContent(await loadContentFiles(root));
    const build = await buildBundle(root, new Date("2026-11-26T00:00:00.000Z"));
    if (!build.ok) throw new Error("the archived copy has findings");
    const fromModel = toQueueCards(model);
    const archivedIds = new Set(
      model.cards
        .filter((card) => card.topic === "dotnet/async-await")
        .map((card) => card.id),
    );
    expect(archivedIds.size).toBeGreaterThan(0);
    expect(fromModel.some((card) => archivedIds.has(card.cardId))).toBe(false);
    expect(bundleQueueCards(build.bundle)).toEqual(fromModel);
  }, 30_000);
});

const edit = async (
  file: string,
  change: (text: string) => string,
): Promise<void> => {
  await writeFile(file, change(await readFile(file, "utf8")));
};

/** The topics of the queue in the order their first card comes. */
const topicsOf = (
  model: ContentModel,
  cards: readonly QueueCard[],
): (string | undefined)[] => {
  const topicOf = new Map(model.cards.map((card) => [card.id, card.topic]));
  return [...new Set(cards.map((card) => topicOf.get(card.cardId)))];
};

describe("a goal in focus", () => {
  it("puts its topics first in the same order from the bundle as from the model", async () => {
    const root = await goalsCopy();
    const { model } = await parseContent(await loadContentFiles(root));
    const build = await buildBundle(root, new Date("2026-12-09T00:00:00.000Z"));
    if (!build.ok) throw new Error("the goals copy has findings");
    const fromModel = toQueueCards(model);
    expect(bundleQueueCards(build.bundle)).toEqual(fromModel);
    expect(topicsOf(model, fromModel)).toEqual([
      "architecture/backpressure",
      "dotnet/async-await",
      "lang-pl/w-restauracji",
    ]);
  }, 30_000);

  it("moves the topics of another goal first once the focus moves to it", async () => {
    const root = await goalsCopy();
    await edit(join(root, "goals/interview-prep/index.md"), (text) =>
      text.replace(/^focus: true\n/m, ""),
    );
    await edit(join(root, "goals/polish-b1/index.md"), (text) =>
      text.replace(/^status: active\n/m, "status: active\nfocus: true\n"),
    );
    const { model } = await parseContent(await loadContentFiles(root));
    const build = await buildBundle(root, new Date("2026-12-09T00:00:00.000Z"));
    if (!build.ok) throw new Error("the goals copy has findings");
    const fromModel = toQueueCards(model);
    expect(bundleQueueCards(build.bundle)).toEqual(fromModel);
    expect(topicsOf(model, fromModel)).toEqual([
      "lang-pl/w-restauracji",
      "architecture/backpressure",
      "dotnet/async-await",
    ]);
  }, 30_000);

  it("gives the order of plain content once the focus is taken off", async () => {
    const root = await goalsCopy();
    const passport = join(root, "goals/interview-prep/index.md");
    await edit(passport, (text) => text.replace(/^focus: true\n/m, ""));
    const plain = toQueueCards(
      (await parseContent(await loadContentFiles(GOLDEN))).model,
    );
    const { model } = await parseContent(await loadContentFiles(root));
    const build = await buildBundle(root, new Date("2026-12-09T00:00:00.000Z"));
    if (!build.ok) throw new Error("the goals copy has findings");
    expect(toQueueCards(model)).toEqual(plain);
    expect(bundleQueueCards(build.bundle)).toEqual(plain);
  }, 30_000);
});
