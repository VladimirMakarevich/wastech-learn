import type { Page } from "@playwright/test";
import { webEvents } from "./content.js";
import { expect, test } from "./fixtures.js";

const card = (page: Page) => page.locator("article.review-card");
const question = (page: Page) => card(page).locator("#q-text");
const body = (page: Page) => card(page).locator(".q-body");
const second = (page: Page) => card(page).locator("[data-second-text]");
const langSwitch = (page: Page) => card(page).locator("[data-lang-switch]");

const currentItem = async (page: Page): Promise<string> =>
  (await card(page).getAttribute("data-item")) ?? "";

const DAY = 86_400_000;

/** Far enough ahead that a card an earlier scenario answered is due again, so no scenario needs an order. */
const start = async (page: Page, query: string): Promise<void> => {
  const now = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(new Date(now + 120 * DAY));
  await page.goto(`/review?${query}`);
  await expect(card(page)).toBeVisible();
};

/** Hides cards with `b` until one of the wanted cards is on screen. */
const skipTo = async (
  page: Page,
  wanted: (cardId: string) => boolean,
): Promise<string> => {
  for (let step = 0; step < 60; step++) {
    const item = await currentItem(page);
    if (wanted(item.split(":")[0] ?? "")) return item;
    await page.keyboard.press("b");
    await expect.poll(() => currentItem(page)).not.toBe(item);
  }
  throw new Error("the wanted card is not in the queue");
};

const KAFKA = "1rd53181";
/** Cards of the bilingual fixture with a second text; the fourth one is the log's suspended leech. */
const TRANSLATED = new Set([KAFKA, "c0a0v9nh", "dsz616wb"]);
const GOAL = "goal=english-interview&module=streams";

test.describe("a card in two languages", () => {
  test("starts in its own language, and a switch is remembered in this browser", async ({
    page,
  }) => {
    await start(page, "mode=all");
    await skipTo(page, (id) => id === KAFKA);
    await expect(body(page)).toHaveAttribute("lang", "en");
    await langSwitch(page).getByRole("button", { name: "RU" }).click();
    await expect(body(page)).toHaveAttribute("lang", "ru");
    await expect(question(page)).toContainText("Консюмер Kafka отстал");
    await start(page, "mode=all");
    await skipTo(page, (id) => id === KAFKA);
    await expect(question(page)).toContainText("Консюмер Kafka отстал");
    await expect(
      langSwitch(page).getByRole("button", { name: "RU" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("a goal's session asks in its study language, whatever was chosen last, and l is for one card", async ({
    page,
  }) => {
    await start(page, "mode=all");
    await skipTo(page, (id) => id === KAFKA);
    await page.keyboard.press("l");
    await expect(body(page)).toHaveAttribute("lang", "ru");

    await start(page, GOAL);
    const seen = new Set<string>();
    for (let step = 0; step < 2; step++) {
      const item = await skipTo(
        page,
        (id) => TRANSLATED.has(id) && !seen.has(id),
      );
      seen.add(item.split(":")[0] ?? "");
      await expect(body(page)).toHaveAttribute("lang", "en");
      await page.keyboard.press("l");
      await expect(body(page)).toHaveAttribute("lang", "ru");
      await page.keyboard.press("b");
      await expect.poll(() => currentItem(page)).not.toBe(item);
    }

    // The choice made outside the goal is still the one ordinary sessions follow.
    expect(
      await page.evaluate(() =>
        localStorage.getItem("wastech-learn.study-lang"),
      ),
    ).toBe("ru");
    await start(page, "goal=team-talk&module=streams");
    await skipTo(page, (id) => id === KAFKA);
    await expect(body(page)).toHaveAttribute("lang", "ru");
  });

  test("shows nothing of the answer before the reveal, in either language", async ({
    page,
  }) => {
    await start(page, GOAL);
    await skipTo(page, (id) => id === "c0a0v9nh");
    for (const lang of ["en", "ru"]) {
      await expect(body(page)).toHaveAttribute("lang", lang);
      await expect(question(page).locator("span.cloze")).toHaveText("[…]");
      const html = await page.locator("main").innerHTML();
      expect(html).not.toContain("SynchronizationContext");
      expect(html).not.toContain("thread pool");
      expect(html).not.toContain("пуле потоков");
      await expect(second(page)).toHaveCount(0);
      if (lang === "en") await page.keyboard.press("l");
    }
    await page.keyboard.press("Space");
    await expect(second(page).locator("span.cloze.open")).toHaveText(
      "SynchronizationContext",
    );
    await expect(second(page)).toContainText("thread pool");
  });

  test("puts the other text under the answer; l hides it and keeps it hidden on the next card", async ({
    page,
  }) => {
    await start(page, GOAL);
    const first = await skipTo(page, (id) => id === KAFKA);
    await page.keyboard.press("Space");
    await expect(langSwitch(page)).toHaveCount(0);
    const text = second(page).locator("#second-text");
    await expect(text).toHaveAttribute("lang", "ru");
    await expect(text).toContainText("Консюмер Kafka отстал");
    await expect(text).toContainText("Ограничить работу в памяти");
    await expect(text.locator("li")).toHaveCount(4);
    await expect(text.locator("input")).toHaveCount(0);
    // The marks belong to the points, not to the language they are read in.
    await expect(body(page).locator(".rubric input")).toHaveCount(4);

    await page.keyboard.press("l");
    await expect(text).toBeHidden();
    await expect(second(page).getByRole("button")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await page.keyboard.press("b");
    await expect.poll(() => currentItem(page)).not.toBe(first);
    await skipTo(page, (id) => TRANSLATED.has(id) && id !== KAFKA);
    await page.keyboard.press("Space");
    await expect(second(page)).toBeVisible();
    await expect(text).toBeHidden();
    await second(page).getByRole("button").click();
    await expect(text).toBeVisible();
  });

  test("asks the reverse side with the text of the same language", async ({
    page,
  }) => {
    await start(page, GOAL);
    await skipTo(page, (id) => id === "dsz616wb");
    const reverse = (await currentItem(page)).endsWith(":rev");
    await expect(question(page)).toContainText(
      reverse ? "Blocking on asynchronous code" : "Sync-over-async",
    );
    await page.keyboard.press("Space");
    await expect(second(page)).toContainText("Блокирующее ожидание");
  });

  test("records the language the answer was shown in, with the hash of that text", async ({
    page,
  }) => {
    const { cards } = (await (
      await page.request.get("/api/bundle")
    ).json()) as {
      cards: {
        id: string;
        contentHash: string;
        translation?: { contentHash: string };
      }[];
    };
    const entry = cards.find((candidate) => candidate.id === KAFKA);
    await start(page, GOAL);
    await skipTo(page, (id) => id === KAFKA);
    await page.keyboard.press("l");
    await page.keyboard.press("Space");
    const since = (await webEvents()).length;
    // After the reveal `l` only hides the second text: what was answered stays what is recorded.
    await page.keyboard.press("l");
    await page.keyboard.press("3");
    await expect.poll(async () => (await webEvents()).length).toBe(since + 1);
    expect((await webEvents()).at(-1)).toMatchObject({
      v: 1,
      kind: "review",
      lang: "ru",
      contentHash: entry?.translation?.contentHash,
    });
  });

  test("a card without a second text and a Polish one have no switch, and l does nothing", async ({
    page,
  }) => {
    await start(page, "mode=all");
    for (const [wanted, lang] of [
      [(id: string) => id === "8cjwncpr", "ru"],
      [(id: string) => id === "e4ej1s8e", "pl"],
    ] as const) {
      await start(page, "mode=all");
      await skipTo(page, wanted);
      await expect(body(page)).toHaveAttribute("lang", lang);
      await expect(langSwitch(page)).toHaveCount(0);
      const before = await body(page).innerHTML();
      await page.keyboard.press("l");
      expect(await body(page).innerHTML()).toBe(before);
      await page.keyboard.press("Space");
      await expect(page.locator(".ratings")).toBeVisible();
      await expect(second(page)).toHaveCount(0);
    }
  });

  test("the key idea beside the card follows the question where the topic has it", async ({
    page,
  }) => {
    const idea = page.locator(".context .key-idea");
    await start(page, GOAL);
    await skipTo(page, (id) => id === KAFKA);
    await expect(idea).toHaveAttribute("lang", "en");
    await page.keyboard.press("l");
    await expect(idea).toHaveAttribute("lang", "ru");
    await expect(idea).toContainText("Медленный консюмер");
    // A topic without a translated key idea shows its own, marked with the language it is in.
    await start(page, GOAL);
    await skipTo(page, (id) => id === "c0a0v9nh" || id === "dsz616wb");
    await expect(body(page)).toHaveAttribute("lang", "en");
    await expect(idea).toHaveAttribute("lang", "ru");
    await expect(idea).toContainText("не блокирует поток");
  });
});
