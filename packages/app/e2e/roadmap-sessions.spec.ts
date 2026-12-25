import type { Page } from "@playwright/test";
import { editFile, nodeQueue, webEvents } from "./content.js";
import { expect, test } from "./fixtures.js";

const GOAL = "/goal/interview-prep";
const BACKPRESSURE = "architecture/backpressure";
const ASYNC = "dotnet/async-await";
/** `runtime` lists `dotnet/async-await` and `architecture/backpressure`; `foundations` adds a planned topic. */
const RUNTIME_TOPICS = new Set([ASYNC, BACKPRESSURE]);

interface BundleView {
  readonly topics: readonly {
    readonly path: string;
    readonly cards: readonly string[];
  }[];
  readonly cards: readonly {
    readonly id: string;
    readonly topic: string;
    readonly status: string;
    readonly file: string;
    readonly contentHash: string;
  }[];
}

const bundleOf = async (page: Page): Promise<BundleView> =>
  (await (await page.request.get("/api/bundle")).json()) as BundleView;

/** The active cards of the topics in their own order, as a quick look shows them. */
const activeCards = (bundle: BundleView, path: string): string[] => {
  const status = new Map(bundle.cards.map((card) => [card.id, card.status]));
  return (
    bundle.topics.find((topic) => topic.path === path)?.cards ?? []
  ).filter((id) => status.get(id) === "active");
};

const DAY = 86_400_000;

/**
 * Moves the browser clock two months ahead: every card answered by an earlier scenario is due again, so the
 * scope has a queue whatever ran before.
 */
const twoMonthsLater = async (page: Page): Promise<void> => {
  const now = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(new Date(now + 60 * DAY));
};

const card = (page: Page) => page.locator("article.review-card");

// Read at once, without waiting for a card: the last one may leave the screen between two questions about it.
const currentItem = (page: Page): Promise<string> =>
  card(page).evaluateAll((cards) => cards[0]?.getAttribute("data-item") ?? "");

const cardOf = (item: string): string => item.slice(0, item.indexOf(":"));

/** The queue's items with one per card, as a session that hides each card it shows meets them. */
const onePerCard = (items: readonly string[]): string[] => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = cardOf(item);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

/** Waits until the card on screen is another one, or the session went to its end. */
const nextCard = async (page: Page, before: string): Promise<void> => {
  await expect
    .poll(async () =>
      page.url().includes("/session-end") || (await card(page).count()) === 0
        ? "end"
        : currentItem(page),
    )
    .not.toBe(before);
};

const flipWalk = async (page: Page, total: number): Promise<string[]> => {
  const counter = page.locator("[data-flip-counter]");
  const shown: string[] = [];
  for (let i = 0; i < total; i++) {
    await expect(counter).toHaveText(`${String(i + 1)} / ${String(total)}`);
    shown.push(
      (await page.locator("article.flip-card").getAttribute("data-card")) ?? "",
    );
    await page.keyboard.press("ArrowRight");
  }
  await expect(page.locator("[data-flip-done]")).toBeVisible();
  return shown;
};

test.describe("roadmap sessions", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("wastech-learn.lang", "en");
    });
  });

  test("a module session takes only its topics from the day's queue, in its order, writes as web and leaves the main queue's limits as they were", async ({
    page,
  }) => {
    await twoMonthsLater(page);
    await page.goto(`${GOAL}?module=runtime`);
    await expect(page.locator("[data-module-panel]")).toHaveAttribute(
      "data-panel-module",
      "runtime",
    );
    const now = await page.evaluate(() => Date.now());
    const bundle = await bundleOf(page);
    const topicOf = new Map(
      bundle.cards.map((entry) => [entry.id, entry.topic]),
    );
    const before = await nodeQueue(now);
    const expected = onePerCard(
      before.entries
        .filter((entry) => RUNTIME_TOPICS.has(topicOf.get(entry.cardId) ?? ""))
        .map((entry) => entry.item),
    );
    expect(expected.length).toBeGreaterThan(2);

    await page.keyboard.press("r");
    await expect(page).toHaveURL(
      /\/review\?goal=interview-prep&module=runtime$/,
    );
    await expect(page.locator("[data-review-scope]")).toHaveText(
      "Interview prep · Runtime",
    );
    await expect(card(page)).toBeVisible();

    const since = (await webEvents()).length;
    const shown: string[] = [];
    const rated: string[] = [];
    for (let step = 0; step < 60; step++) {
      if (
        page.url().includes("/session-end") ||
        (await card(page).count()) === 0
      )
        break;
      const item = await currentItem(page);
      shown.push(item);
      if (rated.length < 2) {
        rated.push(item);
        await page.keyboard.press("Space");
        await expect(page.locator(".ratings")).toBeVisible();
        await page.keyboard.press("3");
      } else await page.keyboard.press("b");
      await nextCard(page, item);
    }
    // A new card answered Good comes back as a learning step once the queue is through; it is hidden then.
    expect(onePerCard(shown)).toEqual(expected);

    // The two ratings went to the log as usual, from this browser, on the cards of the module.
    await expect.poll(async () => (await webEvents()).length - since).toBe(2);
    const events = (await webEvents()).slice(since);
    expect(events.map((event) => event.item)).toEqual(rated);
    for (const event of events) {
      expect(event).toMatchObject({ kind: "review", writer: "web", rating: 3 });
      expect(RUNTIME_TOPICS.has(topicOf.get(cardOf(event.item)) ?? "")).toBe(
        true,
      );
    }

    // Both topics are in the goal in focus, so the end screen counts both cards for it.
    await expect(page).toHaveURL(/\/session-end$/);
    await expect(page.locator("[data-end-goal]")).toHaveText(
      "For the goal “Interview prep”: 2 cards",
    );

    // The main queue afterwards is the one from before without what was answered: the new card the module
    // took counted against its domain's limit, so no other new card came in its place.
    const after = await nodeQueue(await page.evaluate(() => Date.now()));
    const answered = new Set(rated);
    const left = before.entries
      .map((entry) => entry.item)
      .filter((item) => !answered.has(item));
    expect(after.entries.map((entry) => entry.item).sort()).toEqual(
      left.sort(),
    );
  });

  test("a goal session keeps its scope while the content is rebuilt", async ({
    page,
  }) => {
    const bundle = await bundleOf(page);
    const topicOf = new Map(
      bundle.cards.map((entry) => [entry.id, entry.topic]),
    );
    // A card of another topic: the rebuild must not widen the session to it.
    const outside = bundle.cards.find(
      (entry) => entry.status === "active" && !RUNTIME_TOPICS.has(entry.topic),
    );
    if (outside === undefined) throw new Error("no card outside the goal");

    await twoMonthsLater(page);
    await page.goto(GOAL);
    await page.locator("[data-goal-review]").click();
    await expect(page).toHaveURL(/\/review\?goal=interview-prep$/);
    await expect(page.locator("[data-review-scope]")).toHaveText(
      "Interview prep",
    );
    await expect(card(page)).toBeVisible();
    const first = await currentItem(page);
    expect(RUNTIME_TOPICS.has(topicOf.get(cardOf(first)) ?? "")).toBe(true);

    const restore = await editFile(outside.file, (text) =>
      text.replace("## Answer\n\n", "## Answer\n\nEdited: "),
    );
    try {
      await expect
        .poll(
          async () =>
            (await bundleOf(page)).cards.find(
              (entry) => entry.id === outside.id,
            )?.contentHash,
        )
        .not.toBe(outside.contentHash);
      // The same card stays on screen and the rest of the session is still the goal's.
      await expect(card(page)).toHaveAttribute("data-item", first);
      await expect(page.locator("[data-review-scope]")).toBeVisible();
      const since = (await webEvents()).length;
      for (let step = 0; step < 60; step++) {
        if ((await card(page).count()) === 0) break;
        const item = await currentItem(page);
        expect(RUNTIME_TOPICS.has(topicOf.get(cardOf(item)) ?? "")).toBe(true);
        await page.keyboard.press("b");
        await nextCard(page, item);
      }
      // Hiding writes nothing; with no answer the session stays on its calm empty screen.
      expect((await webEvents()).length).toBe(since);
      await expect(page.locator("[data-review-scope-empty]")).toBeVisible();
    } finally {
      await restore();
    }
  });

  test("the quick look of a module and of the goal shows every active card of their topics and writes nothing", async ({
    page,
  }) => {
    const before = (await webEvents()).length;
    const writes: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET") writes.push(request.url());
    });
    const bundle = await bundleOf(page);
    const backpressure = activeCards(bundle, BACKPRESSURE);
    const asyncCards = activeCards(bundle, ASYNC);
    expect(backpressure.length).toBeGreaterThan(0);
    expect(asyncCards.length).toBeGreaterThan(0);

    await page.goto(`${GOAL}?module=foundations`);
    await expect(page.locator("[data-module-panel]")).toHaveAttribute(
      "data-panel-module",
      "foundations",
    );
    await page.keyboard.press("f");
    await expect(page).toHaveURL(
      /\/goal\/interview-prep\/flip\?module=foundations$/,
    );
    await expect(page.locator(".flip-title")).toHaveText(
      "Interview prep · Foundations",
    );
    expect(await flipWalk(page, backpressure.length)).toEqual(backpressure);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/goal\/interview-prep\?module=foundations$/);
    await expect(page.locator("[data-module-panel]")).toHaveAttribute(
      "data-panel-module",
      "foundations",
    );

    // The goal: its topics in the order of the modules, a topic two modules list shown once.
    await page.locator("[data-goal-flip]").click();
    await expect(page).toHaveURL(/\/goal\/interview-prep\/flip$/);
    const goalCards = [...backpressure, ...asyncCards];
    expect(await flipWalk(page, goalCards.length)).toEqual(goalCards);
    await page.keyboard.press("s");
    await expect(page.locator("[data-flip-counter]")).toHaveText(
      `1 / ${String(goalCards.length)}`,
    );
    const shuffled = await flipWalk(page, goalCards.length);
    expect([...shuffled].sort()).toEqual([...goalCards].sort());

    expect(writes).toEqual([]);
    expect((await webEvents()).length).toBe(before);
  });

  test("a draft module offers neither a session nor a quick look", async ({
    page,
  }) => {
    await page.goto(`${GOAL}?module=ai-systems`);
    await expect(page.locator("[data-module-panel]")).toHaveAttribute(
      "data-panel-module",
      "ai-systems",
    );
    await expect(page.locator("[data-module-review]")).toHaveCount(0);
    await expect(page.locator("[data-module-flip]")).toHaveCount(0);
    await page.keyboard.press("r");
    await expect(page).toHaveURL(/\/goal\/interview-prep\?module=ai-systems$/);
  });

  test("a link to a module or goal no longer in the content narrows to nothing and leads back", async ({
    page,
  }) => {
    const before = (await webEvents()).length;
    await page.goto("/review?goal=interview-prep&module=gone");
    const back = page.locator("[data-review-stale-back]");
    await expect(back).toHaveText("Back to the goal");
    await expect(card(page)).toHaveCount(0);
    await back.click();
    await expect(page).toHaveURL(/\/goal\/interview-prep$/);

    await page.goto("/review?goal=gone&mode=all");
    await expect(back).toHaveText("All goals");
    await expect(card(page)).toHaveCount(0);
    await back.click();
    await expect(page).toHaveURL(/\/goals$/);

    await page.goto(`${GOAL}/flip?module=gone`);
    await expect(page.locator("[data-flip-missing]")).toHaveText(
      "This module is no longer in the goal",
    );
    await page.goto("/goal/gone/flip");
    await expect(page.locator("[data-flip-missing]")).toHaveText(
      "This goal is not in the content",
    );
    expect((await webEvents()).length).toBe(before);
  });
});
