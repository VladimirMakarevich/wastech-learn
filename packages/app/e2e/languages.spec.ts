import type { Page } from "@playwright/test";
import { webEvents } from "./content.js";
import { expect, test } from "./fixtures.js";
import { axeClean, horizontalOverflow } from "./page-checks.js";

const card = (page: Page) => page.locator("article.review-card");
const question = (page: Page) => card(page).locator("#q-text");
const body = (page: Page) => card(page).locator(".q-body");
const second = (page: Page) => card(page).locator("[data-second-text]");
const langSwitch = (page: Page) => card(page).locator("[data-lang-switch]");

const currentItem = async (page: Page): Promise<string> =>
  (await card(page).getAttribute("data-item")) ?? "";

const DAY = 86_400_000;

/** Far enough ahead that a card an earlier scenario answered is due again, whatever ran before. */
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
    // Taken back, or the log keeps an answer from months ahead and a later spec finds this card not due yet.
    await page.keyboard.press("u");
    await expect.poll(async () => (await webEvents()).length).toBe(since + 2);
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

test.describe("a topic and its cards in two languages", () => {
  const TOPIC = "/topic/architecture/backpressure";
  const topicSwitch = (page: Page) =>
    page.locator(".topic-head [data-lang-switch]");

  test("Topic switches the title, the key idea and the summary, and keeps the place", async ({
    page,
  }) => {
    await page.goto(TOPIC);
    const title = page.locator(".topic-head h2");
    const idea = page.locator(".topic-idea");
    await expect(title).toHaveText("Backpressure");
    await page.locator("nav.toc a").nth(6).click();
    const heading = page.locator("#misconceptions");
    const top = () =>
      heading.evaluate((element) => element.getBoundingClientRect().top);
    await expect.poll(top).toBeLessThan(200);
    const before = await top();
    await page.keyboard.press("l");
    await expect(title).toHaveText("Backpressure: обратное давление");
    await expect(title).toHaveAttribute("lang", "ru");
    await expect(idea).toContainText("Медленный консюмер");
    await expect(page.locator("article.summary")).toContainText(
      "Буфер побольше всё исправит",
    );
    await expect
      .poll(async () => Math.abs((await top()) - before))
      .toBeLessThan(3);

    // The questions the owner asked themselves have no second text.
    const questions = page
      .locator("#open-questions")
      .locator("xpath=../following-sibling::div[1]");
    await expect(questions).toHaveAttribute("lang", "en");
    await expect(questions).toContainText("How do gRPC streams");
    // Lists stay in the topic's own language: only its own screen is translated.
    await page.goto("/browser");
    await expect(
      page.locator('[data-filter="topic"] option', {
        hasText: /^Backpressure$/,
      }),
    ).toHaveCount(1);
  });

  test("a topic without a second text has no switch and keeps its language", async ({
    page,
  }) => {
    await page.goto("/topic/dotnet/async-await");
    await expect(page.locator(".topic-head h2")).toHaveAttribute("lang", "ru");
    await expect(topicSwitch(page)).toHaveCount(0);
    await page.keyboard.press("l");
    await expect(page.locator(".topic-head h2")).toHaveText(
      "Async/await в .NET",
    );
  });

  test("the choice made on Topic or in Cards is remembered everywhere", async ({
    page,
  }) => {
    await page.goto(TOPIC);
    await topicSwitch(page).getByRole("button", { name: "RU" }).click();
    await page.reload();
    await expect(page.locator(".topic-head h2")).toHaveAttribute("lang", "ru");

    await page.goto(`/browser?items=${KAFKA}:main`);
    await page.locator(".row-open").first().click();
    const drawer = page.locator("aside.drawer");
    await expect(drawer.locator(".question")).toHaveAttribute("lang", "ru");
    await page.keyboard.press("l");
    await expect(drawer.locator(".question")).toContainText("A Kafka consumer");
    await expect(drawer.locator(".answer")).toHaveAttribute("lang", "en");
    await page.reload();
    await page.locator(".row-open").first().click();
    await expect(drawer.locator(".question")).toHaveAttribute("lang", "en");
  });

  test("a topic's quick look switches its cards, a goal's follows the goal", async ({
    page,
  }) => {
    const flip = page.locator("article.flip-card");
    const flipTo = async (id: string): Promise<void> => {
      await page.keyboard.press("Home");
      for (let step = 0; step < 40; step++) {
        // The counter first: the card on screen a moment after a click may still be the previous one.
        await expect(page.locator("[data-flip-counter]")).toHaveText(
          new RegExp(`^\\s*${String(step + 1)} /`),
        );
        if ((await flip.getAttribute("data-card")) === id) return;
        await page.locator("[data-flip-next]").click();
      }
      throw new Error("the wanted card is not in the look-through");
    };
    await page.goto(`${TOPIC}/flip`);
    await expect(flip).toBeVisible();
    await flipTo(KAFKA);
    await page.keyboard.press("l");
    await expect(flip.locator(".q-body")).toHaveAttribute("lang", "ru");
    await expect(flip.locator(".answer")).toContainText("Ограничить работу");
    await page.reload();
    await expect(flip).toBeVisible();
    await flipTo(KAFKA);
    await expect(flip.locator(".q-body")).toHaveAttribute("lang", "ru");

    await page.goto("/goal/english-interview/flip");
    await expect(flip).toBeVisible();
    await flipTo("c0a0v9nh");
    await expect(flip.locator(".q-body")).toHaveAttribute("lang", "en");
    await page.keyboard.press("l");
    await expect(flip.locator(".q-body")).toHaveAttribute("lang", "ru");
    await flipTo("dsz616wb");
    await expect(flip.locator(".q-body")).toHaveAttribute("lang", "en");
    expect(
      await page.evaluate(() =>
        localStorage.getItem("wastech-learn.study-lang"),
      ),
    ).toBe("ru");
  });
});

test.describe("quality of the screens with two texts", () => {
  /** Leads through every state that shows a switch or a second text; `check` looks at each. */
  const everyState = async (
    page: Page,
    check: (where: string) => Promise<void>,
  ): Promise<void> => {
    await start(page, GOAL);
    await skipTo(page, (id) => id === KAFKA);
    await check("Review, question");
    await page.keyboard.press("Space");
    await expect(second(page).locator("#second-text")).toBeVisible();
    await check("Review, both texts");
    await page.keyboard.press("l");
    await expect(second(page).locator("#second-text")).toBeHidden();
    await check("Review, second text folded");
    await page.keyboard.press("l");

    await page.goto("/topic/architecture/backpressure");
    await expect(page.locator(".topic-head h2")).toBeVisible();
    await page.keyboard.press("l");
    await expect(page.locator(".topic-head h2")).toHaveAttribute("lang", "ru");
    await check("Topic in its second language");

    await page.goto("/goal/english-interview/flip");
    await expect(page.locator("article.flip-card")).toBeVisible();
    await expect(
      page.locator("article.flip-card [data-lang-switch]"),
    ).toBeVisible();
    await check("Quick look");

    await page.goto(`/browser?items=${KAFKA}:main`);
    await page.locator(".row-open").first().click();
    await expect(page.locator("aside.drawer [data-lang-switch]")).toBeVisible();
    await check("Cards, side panel");
  };

  for (const scheme of ["dark", "light"] as const)
    test(`have no serious or critical accessibility violation, ${scheme} theme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await everyState(page, (where) => axeClean(page, where));
    });

  test("fit 360 px and mark every text with the language it is in", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await everyState(page, async (where) => {
      expect(await horizontalOverflow(page), where).toBeLessThanOrEqual(0);
      // Russian text under an English mark, or the other way round, is what a screen reader would mangle.
      const wrong = await page
        .locator(
          ".q-body, #second-text, .key-idea, .topic-head h2, .topic-idea, article.summary > [lang], aside.drawer .question, aside.drawer .answer",
        )
        .evaluateAll((nodes) =>
          nodes.flatMap((node) => {
            const own = node.cloneNode(true) as HTMLElement;
            // The nearest mark counts for a text, so a nested one in another language is judged by itself.
            for (const nested of own.querySelectorAll(
              "[lang], .req, .rubric-h, .hint, .second-h, svg, code, pre",
            ))
              nested.remove();
            const text = own.textContent;
            const cyrillic = (text.match(/[а-яё]/gi) ?? []).length;
            const latin = (text.match(/[a-z]/gi) ?? []).length;
            if (cyrillic + latin < 40) return [];
            const lang = node.closest("[lang]")?.getAttribute("lang");
            return cyrillic > latin === (lang === "ru")
              ? []
              : [`${String(lang)}: ${text.trim().slice(0, 60)}`];
          }),
        );
      expect(wrong, where).toEqual([]);
    });
  });
});
