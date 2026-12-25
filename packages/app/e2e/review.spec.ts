import type { Page } from "@playwright/test";
import { editFile, webEvents } from "./content.js";
import { expect, test } from "./fixtures.js";

const card = (page: Page) => page.locator("article.review-card");

const currentItem = async (page: Page): Promise<string> =>
  (await card(page).getAttribute("data-item")) ?? "";

const DAY = 86_400_000;

const daysLater = async (page: Page, days: number): Promise<void> => {
  const now = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(new Date(now + days * DAY));
};

/**
 * Moves the browser clock two months ahead: every card answered by an earlier scenario is due again, so a
 * scenario that needs a full queue does not depend on what ran before it.
 */
const twoMonthsLater = (page: Page): Promise<void> => daysLater(page, 60);

const startReview = async (page: Page, mode = "all"): Promise<void> => {
  await page.goto(`/review?mode=${mode}`);
  await expect(card(page)).toBeVisible();
};

/** Shows the answer and rates the card on screen; resolves once another card (or the end) is on screen. */
const answer = async (page: Page, key: string): Promise<void> => {
  const before = await currentItem(page);
  await page.keyboard.press("Space");
  await expect(page.locator(".ratings")).toBeVisible();
  await page.keyboard.press(key);
  await expect
    .poll(async () =>
      page.url().includes("/session-end") ? "end" : currentItem(page),
    )
    .not.toBe(before);
};

/** Hides cards with `b`, one at a time, until the card on screen is the one wanted. */
const skipUntil = async (
  page: Page,
  wanted: () => Promise<boolean>,
): Promise<void> => {
  for (let step = 0; step < 40; step++) {
    if ((await card(page).count()) === 0) break;
    if (await wanted()) return;
    const before = await currentItem(page);
    await page.keyboard.press("b");
    await expect.poll(() => currentItem(page)).not.toBe(before);
  }
  throw new Error("the wanted card is not in the queue");
};

const findPolishCard = (page: Page): Promise<void> =>
  skipUntil(
    page,
    async () =>
      (await card(page).locator(".q-body").getAttribute("lang")) === "pl",
  );

const newEvents = async (since: number) => (await webEvents()).slice(since);

/** The events written since `since`, once there are `count` of them: the app sends them in the background. */
const eventsAfter = async (since: number, count: number) => {
  await expect
    .poll(async () => (await newEvents(since)).length)
    .toBeGreaterThanOrEqual(count);
  return newEvents(since);
};

/** A Polish voice that records what it is asked to say, standing in for the OS voices. */
const fakePolishVoice = (page: Page, withVoice: boolean) =>
  page.addInitScript((enabled: boolean) => {
    const spoken: { text: string; lang: string }[] = [];
    const voices = enabled
      ? [
          {
            lang: "pl-PL",
            name: "Polski",
            default: false,
            localService: true,
            voiceURI: "pl",
          },
        ]
      : [];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak: (utterance: { text: string; lang: string }) =>
          spoken.push({ text: utterance.text, lang: utterance.lang }),
        cancel: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: class {
        text: string;
        lang = "";
        voice: unknown = null;
        constructor(text: string) {
          this.text = text;
        }
      },
    });
    Object.assign(window, { spoken });
  }, withVoice);

/** Catches `vscode://` links instead of handing them to the OS. */
const catchEditorLinks = (page: Page) =>
  page.addInitScript(() => {
    const opened: string[] = [];
    document.addEventListener(
      "click",
      (event) => {
        const link = (event.target as Element | null)?.closest(
          'a[href^="vscode:"]',
        );
        if (link !== null && link !== undefined) {
          event.preventDefault();
          opened.push(link.getAttribute("href") ?? "");
        }
      },
      true,
    );
    Object.assign(window, { opened });
  });

test.describe("review", () => {
  test("a card edited since its last answer is marked and can start over", async ({
    page,
    logFixture,
  }) => {
    // The scenario edits the card itself: whatever earlier scenarios answered, its text now differs from
    // the text it was last answered on.
    const id = logFixture.changed.slice(0, logFixture.changed.indexOf(":"));
    const bundle = (await (await page.request.get("/api/bundle")).json()) as {
      cards: {
        id: string;
        file: string;
        idea?: string;
        contentHash: string;
      }[];
    };
    const leech = bundle.cards.find((candidate) =>
      logFixture.leech.startsWith(`${candidate.id}:`),
    );
    if (leech === undefined) throw new Error("the leech is not in the bundle");
    const entry = bundle.cards.find((candidate) => candidate.id === id);
    if (entry === undefined)
      throw new Error("the changed card is not in the bundle");
    const restore = await editFile(entry.file, (text) =>
      text.replace("## Answer\n\n", "## Answer\n\nEdited: "),
    );
    // The leech is about the same idea, and only one of the two is asked on a day. Given an idea of
    // its own, or the scenario passes only when an earlier one happened to answer the leech.
    const restoreLeech = await editFile(leech.file, (text) =>
      text.replace(/^idea: .*$/m, "idea: e2e-of-its-own"),
    );
    try {
      await expect
        .poll(async () => {
          const next = (await (
            await page.request.get("/api/bundle")
          ).json()) as typeof bundle;
          const cardOf = (wanted: string) =>
            next.cards.find((candidate) => candidate.id === wanted);
          return (
            cardOf(id)?.contentHash !== entry.contentHash &&
            cardOf(leech.id)?.idea === "e2e-of-its-own"
          );
        })
        .toBe(true);
      // This one card has to be due. An answer to it after a long break may have put it months away.
      await daysLater(page, 365);
      await startReview(page);
      await skipUntil(
        page,
        async () => (await currentItem(page)) === logFixture.changed,
      );
      await expect(page.locator(".status-changed")).toBeVisible();
      const since = (await webEvents()).length;
      await page.getByRole("button", { name: /over|заново|od nowa/ }).click();
      expect(await eventsAfter(since, 1)).toEqual([
        expect.objectContaining({ kind: "reset", item: logFixture.changed }),
      ]);
    } finally {
      await restoreLeech();
      await restore();
    }
  });

  test("a scenario card grades by its rubric, a cloze hides only the asked gap, vocab asks both ways", async ({
    page,
  }) => {
    await twoMonthsLater(page);
    await startReview(page);
    const typeChip = card(page).locator(".meta-tags .chip").last();
    const checked = new Set<string>();
    // One pass over the queue: each card type is checked when it comes up, in whatever order srs put it.
    for (
      let step = 0;
      step < 60 && checked.size < 3 && (await card(page).count()) > 0;
      step++
    ) {
      const type = ((await typeChip.textContent()) ?? "").split(" ")[0] ?? "";
      const item = await currentItem(page);
      if (type === "scenario" && !checked.has("scenario")) {
        await page.keyboard.press("Space");
        const boxes = page.locator(".rubric input[type=checkbox]");
        await expect(boxes.first()).toBeVisible();
        expect(await boxes.count()).toBeGreaterThanOrEqual(3);
        await expect(page.locator(".answer-block .hint")).toHaveCount(1);
        const labels = page.locator(".rubric label");
        for (let index = 0; index < (await labels.count()); index++)
          if ((await labels.nth(index).locator(".req").count()) > 0)
            await boxes.nth(index).check();
        await expect(page.locator(".ratings button.suggested")).toHaveCount(1);
        checked.add("scenario");
      } else if (type === "cloze" && !checked.has("cloze")) {
        const asked = card(page).locator(".question span.cloze");
        await expect(asked).toHaveCount(1);
        await expect(asked).toHaveText("[…]");
        await page.keyboard.press("Space");
        await expect(
          card(page).locator(".question span.cloze.open"),
        ).not.toHaveText("[…]");
        checked.add("cloze");
      } else if (type === "vocab" && !checked.has("vocab")) {
        expect(item).toMatch(/:(fwd|rev)$/);
        // The reverse side never shows the example sentence: it holds the very word being asked.
        if (item.endsWith(":rev"))
          await expect(card(page).locator(".question em")).toHaveCount(0);
        checked.add("vocab");
      }
      await page.keyboard.press("b");
      await expect
        .poll(async () =>
          (await card(page).count()) === 0 ? "gone" : currentItem(page),
        )
        .not.toBe(item);
    }
    expect([...checked].sort()).toEqual(["cloze", "scenario", "vocab"]);
  });

  test("records confidence, answer time, content hash and scheduler, and null when confidence is skipped", async ({
    page,
  }) => {
    const since = (await webEvents()).length;
    await startReview(page);
    const first = await currentItem(page);
    await page.keyboard.press("2");
    await expect(page.locator(".seg button[aria-pressed=true]")).toHaveCount(1);
    await answer(page, "3");
    await answer(page, "3");
    const written = await eventsAfter(since, 2);
    expect(written).toHaveLength(2);
    expect(written[0]).toMatchObject({
      kind: "review",
      item: first,
      rating: 3,
      confidence: 2,
      writer: "web",
      device: "e2e",
      sched: "ts-fsrs@6.0.1/FSRS-7",
    });
    expect(written[0]?.contentHash).toMatch(/^sha256:/);
    expect(typeof written[0]?.durMs).toBe("number");
    expect(written[1]?.confidence).toBeNull();
  });

  test("shows the intervals each rating would give, with full labels and shortcuts", async ({
    page,
  }) => {
    await startReview(page);
    await page.keyboard.press("Space");
    const buttons = page.locator(".ratings button");
    await expect(buttons).toHaveCount(4);
    for (const [index, key] of ["1", "2", "3", "4"].entries()) {
      const button = buttons.nth(index);
      await expect(button).toHaveAttribute(
        "aria-keyshortcuts",
        new RegExp(`^${key}`),
      );
      await expect(button).toHaveAccessibleName(
        new RegExp(`^${key} \\S.* \\S+$`),
      );
      await expect(button.locator(".iv")).not.toBeEmpty();
    }
    await expect(
      page.locator('.ratings button[data-rating="3"]'),
    ).toBeFocused();
  });

  test("u takes the last rating back and puts the card on screen again", async ({
    page,
  }) => {
    await startReview(page);
    const first = await currentItem(page);
    await answer(page, "1");
    const since = (await webEvents()).length;
    await page.keyboard.press("u");
    await expect.poll(() => currentItem(page)).toBe(first);
    const [undo] = await eventsAfter(since, 1);
    const rating = (await webEvents()).findLast(
      (event) => event.kind === "review" && event.item === first,
    );
    expect(undo).toMatchObject({
      kind: "undo",
      item: first,
      target: rating?.id,
    });
  });

  test("u on the session end takes the last rating back and reopens the session on that card", async ({
    page,
  }) => {
    await startReview(page);
    const first = await currentItem(page);
    await answer(page, "4");
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/session-end$/);
    const since = (await webEvents()).length;
    await expect(page.locator("[data-undo]")).toBeVisible();
    await page.keyboard.press("u");
    await expect(page).toHaveURL(/\/review$/);
    await expect.poll(() => currentItem(page)).toBe(first);
    const [undo] = await eventsAfter(since, 1);
    expect(undo).toMatchObject({ kind: "undo", item: first });
  });

  test("! suspends the card, b hides it without writing anything", async ({
    page,
  }) => {
    await startReview(page);
    const since = (await webEvents()).length;
    const suspended = await currentItem(page);
    await page.keyboard.press("!");
    await expect.poll(() => currentItem(page)).not.toBe(suspended);
    const buried = await currentItem(page);
    await page.keyboard.press("b");
    await expect.poll(() => currentItem(page)).not.toBe(buried);
    const written = await newEvents(since);
    expect(written).toEqual([
      expect.objectContaining({ kind: "suspend", item: suspended }),
    ]);
    await page.reload();
    await expect(card(page)).toBeVisible();
    expect(await currentItem(page)).not.toBe(suspended);
  });

  test("o opens the topic, Shift+E opens the card's file in VS Code", async ({
    page,
  }) => {
    await catchEditorLinks(page);
    await startReview(page);
    const status = (await (await page.request.get("/api/status")).json()) as {
      contentPath: string;
    };
    await page.keyboard.press("Shift+E");
    const opened = await page.evaluate(
      () => (window as unknown as { opened: string[] }).opened,
    );
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatch(
      new RegExp(
        `^vscode://file${status.contentPath}/content/.+/cards/[0-9a-z]{8}\\.md$`,
      ),
    );
    await page.keyboard.press("o");
    await expect(page).toHaveURL(/\/topic\/[a-z0-9-]+\/[a-z0-9-]+$/);
  });

  test("a Polish card offers its voice and p reads it in pl-PL", async ({
    page,
  }) => {
    await fakePolishVoice(page, true);
    await startReview(page);
    await findPolishCard(page);
    // The reverse side and cloze gaps read aloud only after the reveal, so the answer is not given away.
    await page.keyboard.press("Space");
    const listen = page.locator(".meta-tags .icon-btn");
    await expect(listen).toBeVisible();
    await page.keyboard.press("p");
    const spoken = await page.evaluate(
      () =>
        (window as unknown as { spoken: { text: string; lang: string }[] })
          .spoken,
    );
    expect(spoken).toHaveLength(1);
    expect(spoken[0]?.lang).toBe("pl-PL");
    expect(spoken[0]?.text.trim()).not.toBe("");
  });

  test("without a Polish voice there is no button and nothing fails", async ({
    page,
  }) => {
    await fakePolishVoice(page, false);
    await startReview(page);
    await findPolishCard(page);
    await page.keyboard.press("Space");
    await expect(page.locator(".meta-tags .icon-btn")).toHaveCount(0);
    await page.keyboard.press("p");
  });

  test("u after a rating that suspended a leech takes back both events", async ({
    page,
  }) => {
    const restore = await editFile("learn.config.json", (text) =>
      text.replace('"leechThreshold": 8', '"leechThreshold": 1'),
    );
    try {
      await expect
        .poll(
          async () =>
            (
              (await (await page.request.get("/api/status")).json()) as {
                config: { leechThreshold: number };
              }
            ).config.leechThreshold,
        )
        .toBe(1);
      await startReview(page);
      // Only forgetting an item in the review phase is a lapse; earlier scenarios may have left new or
      // learning cards at the front.
      await skipUntil(
        page,
        async () => (await card(page).getAttribute("data-phase")) === "review",
      );
      const since = (await webEvents()).length;
      await answer(page, "1");
      const rated = await eventsAfter(since, 2);
      expect(rated.map((event) => event.kind)).toEqual(["review", "suspend"]);
      await page.keyboard.press("u");
      await expect.poll(async () => (await newEvents(since)).length).toBe(4);
      const undos = (await newEvents(since)).slice(2);
      expect(undos.map((event) => [event.kind, event.target])).toEqual(
        rated.map((event) => ["undo", event.id]),
      );
    } finally {
      await restore();
      await expect
        .poll(
          async () =>
            (
              (await (await page.request.get("/api/status")).json()) as {
                config: { leechThreshold: number };
              }
            ).config.leechThreshold,
        )
        .toBe(8);
    }
  });

  test("a session of 20 review items runs on the keyboard alone, with the focus always visible", async ({
    page,
  }) => {
    await twoMonthsLater(page);
    await startReview(page);
    await page.evaluate(() => {
      const timings: number[] = [];
      let pressed: number | null = null;
      document.addEventListener(
        "keydown",
        (event) => {
          if (
            document.querySelector(".ratings") !== null &&
            ["1", "2", "3", "4", " "].includes(event.key)
          )
            pressed = performance.now();
        },
        true,
      );
      new MutationObserver(() => {
        if (pressed !== null && document.querySelector(".tray-row") !== null) {
          const started = pressed;
          pressed = null;
          requestAnimationFrame(() =>
            timings.push(performance.now() - started),
          );
        }
      }).observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
      });
      Object.assign(window, { timings });
    });
    const since = (await webEvents()).length;
    const seen: string[] = [];
    for (let index = 0; index < 20; index++) {
      seen.push(await currentItem(page));
      expect(
        await page.evaluate(
          () => document.activeElement?.matches(":focus-visible") ?? false,
        ),
      ).toBe(true);
      await answer(page, "3");
    }
    expect(new Set(seen).size).toBe(20);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/session-end$/);
    const written = (await newEvents(since)).filter(
      (event) => event.kind === "review",
    );
    expect(written.map((event) => event.item)).toEqual(seen);
    const timings = await page.evaluate(
      () => (window as unknown as { timings: number[] }).timings,
    );
    const sorted = [...timings].sort((a, b) => a - b);
    expect(sorted.length).toBeGreaterThanOrEqual(19);
    console.log(
      `next card after a rating, median of ${String(sorted.length)}: ${(sorted[Math.floor(sorted.length / 2)] ?? 0).toFixed(1)} ms`,
    );
    expect(sorted[Math.floor(sorted.length / 2)]).toBeLessThan(50);
  });
});
