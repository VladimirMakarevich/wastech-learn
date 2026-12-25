import { describe, expect, it } from "vitest";
import { buildBundle } from "../src/index.js";
import { bilingualCopy } from "./helpers.js";

const build = async () => {
  const result = await buildBundle(
    await bilingualCopy(),
    new Date("2026-12-25T00:00:00Z"),
  );
  if (!result.ok) throw new Error(JSON.stringify(result.findings));
  return result.bundle;
};

describe("the bundle of topics in two languages", () => {
  it("has the title, the key idea and the summary of a translated topic", async () => {
    const { topics } = await build();
    const topic = topics.find(
      (entry) => entry.path === "architecture/backpressure",
    );
    expect(topic?.title).toBe("Backpressure");
    expect(topic?.translation).toMatchObject({
      lang: "ru",
      title: "Backpressure: обратное давление",
    });
    expect(topic?.translation?.keyIdeaHtml).toContain("Медленный консюмер");
    const names = topic?.translation?.summary?.map((section) => section.name);
    expect(names).toEqual(
      topic?.summary
        .map((section) => section.name)
        .filter((name) => name !== "Open questions"),
    );
  }, 30_000);

  it("has no translation of a topic only whose cards are translated", async () => {
    const { topics, cards } = await build();
    expect(
      topics.find((entry) => entry.path === "dotnet/async-await"),
    ).not.toHaveProperty("translation");
    expect(
      cards
        .filter((card) => card.translation !== undefined)
        .map((card) => [card.id, card.translation?.lang]),
    ).toEqual([
      ["0d1gjcys", "ru"],
      ["1rd53181", "ru"],
      ["c0a0v9nh", "en"],
      ["dsz616wb", "en"],
    ]);
  }, 30_000);

  it("keeps both texts of a card in step: gaps, sides and rubric points", async () => {
    const { cards } = await build();
    const byId = new Map(cards.map((card) => [card.id, card]));
    expect(byId.get("c0a0v9nh")?.translation?.questionHtml).toContain(
      'data-cloze="1"',
    );
    expect(byId.get("dsz616wb")?.translation?.reverseHtml).toContain(
      "Blocking on asynchronous code",
    );
    const scenario = byId.get("1rd53181");
    expect(scenario?.translation?.rubric.map((item) => item.required)).toEqual(
      scenario?.rubric.map((item) => item.required),
    );
  }, 30_000);

  it("carries the study language of a goal that names one", async () => {
    const { goals = [] } = await build();
    expect(goals.map((goal) => [goal.slug, goal.lang, goal.studyLang])).toEqual(
      [
        ["english-interview", "ru", "en"],
        ["team-talk", "ru", undefined],
      ],
    );
  }, 30_000);
});
