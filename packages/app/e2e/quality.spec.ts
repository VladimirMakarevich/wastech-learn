import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { editFile, nodeDue, webEvents } from "./content.js";
import { expect, test } from "./fixtures.js";

const ROUTES = [
  "/",
  "/review?mode=all",
  "/topic/architecture/backpressure",
  "/topic/architecture/backpressure/glossary",
  "/topic/architecture/backpressure/glossary?view=cards",
  "/glossary",
  "/goal/interview-prep/glossary",
  "/goals",
  "/goal/interview-prep",
  "/goal/interview-prep?module=defense",
  "/goal/old-exam",
  "/browser",
  "/stats",
  "/settings",
] as const;

/** Ends a short session, so the summary screen has something to show. */
const sessionSummary = async (page: Page): Promise<void> => {
  await page.goto("/review?mode=all");
  await expect(page.locator("article.review-card")).toBeVisible();
  await page.keyboard.press("Space");
  await page.keyboard.press("3");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/session-end$/);
};

const screenReady = async (page: Page): Promise<void> => {
  await expect(
    page.locator(".screen, wl-review article, wl-review .end").first(),
  ).toBeVisible();
};

/** Fails on any serious or critical WCAG A or AA violation on the page as it is now. */
const axeClean = async (page: Page, where: string): Promise<void> => {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const serious = result.violations
    .filter(
      (violation) =>
        violation.impact === "serious" || violation.impact === "critical",
    )
    .map(
      (violation) =>
        `${where}: ${violation.id} (${String(violation.nodes.length)}) ${violation.nodes[0]?.target.join(" ") ?? ""} ${violation.nodes.map((node) => node.any[0]?.message ?? "").join(" | ")}`,
    );
  expect(serious).toEqual([]);
};

/** The goal list with its done and archived goals open, a state no route reaches by itself. */
const goalsExpanded = async (page: Page): Promise<void> => {
  await page.goto("/goals");
  await page.locator("[data-show-rest]").click();
  await expect(
    page.locator('[data-goal-group="rest"] [data-goal]'),
  ).toHaveCount(2);
};

const horizontalOverflow = async (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

test.describe("quality", () => {
  for (const scheme of ["dark", "light"] as const) {
    test(`no serious or critical accessibility violation on any screen, ${scheme} theme`, async ({
      page,
    }) => {
      // Without motion: the tray fades in, and a contrast measured mid-fade is not the contrast on screen.
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      const check = (where: string): Promise<void> => axeClean(page, where);
      for (const route of ROUTES) {
        await page.goto(route);
        await screenReady(page);
        await check(route);
      }
      await page.goto("/review?mode=all");
      await expect(page.locator("article.review-card")).toBeVisible();
      await page.keyboard.press("Space");
      await expect(page.locator(".ratings")).toBeVisible();
      await check("/review answer");
      await goalsExpanded(page);
      await check("/goals with done and archived");
      await sessionSummary(page);
      await check("/session-end");
    });
  }

  test("no horizontal scroll at 360 px on any screen", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const route of ROUTES) {
      await page.goto(route);
      await screenReady(page);
      expect(await horizontalOverflow(page), route).toBeLessThanOrEqual(0);
    }
    await goalsExpanded(page);
    expect(
      await horizontalOverflow(page),
      "/goals with done and archived",
    ).toBeLessThanOrEqual(0);
    await sessionSummary(page);
    expect(await horizontalOverflow(page), "/session-end").toBeLessThanOrEqual(
      0,
    );
  });

  test("the narrow layout, its header row and tab bar, has no serious or critical accessibility violation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const route of ["/", "/goal/interview-prep"]) {
      await page.goto(route);
      await screenReady(page);
      await axeClean(page, `360 px ${route}`);
    }
  });

  test("the goal screens keep to 360 px in Russian and Polish, the longest labels", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const lang of ["ru", "pl"] as const) {
      await page.addInitScript((value) => {
        localStorage.setItem("wastech-learn.lang", value);
      }, lang);
      for (const route of [
        "/",
        "/topic/architecture/backpressure",
        "/goals",
        "/goal/interview-prep",
      ]) {
        await page.goto(route);
        await screenReady(page);
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        expect(
          await horizontalOverflow(page),
          `${lang} ${route}`,
        ).toBeLessThanOrEqual(0);
      }
      // Five tabs at the bottom, Settings beside language and theme: no tab label is cut short.
      await expect(page.locator("nav .nav-label:visible")).toHaveCount(5);
      expect(
        await page
          .locator("nav .nav-label:visible")
          .evaluateAll((labels) =>
            labels
              .filter((label) => label.scrollWidth > label.clientWidth)
              .map((label) => label.textContent),
          ),
        `${lang} tab labels`,
      ).toEqual([]);
      await expect(page.locator(".prefs-link")).toBeVisible();
    }
  });

  test("the goal line on Home and the goal badge on Topic lead to the Roadmap from the keyboard", async ({
    page,
  }) => {
    const tabTo = async (target: string): Promise<void> => {
      for (let step = 0; step < 60; step += 1) {
        await page.keyboard.press("Tab");
        if (
          await page.evaluate(
            (selector) => document.activeElement?.matches(selector) ?? false,
            target,
          )
        )
          return;
      }
      throw new Error(`Tab never reached ${target}`);
    };
    await page.goto("/");
    await expect(page.locator("[data-home-goal]")).toBeVisible();
    await tabTo("[data-home-goal] a");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/goal\/interview-prep$/);

    await page.goto("/topic/architecture/backpressure");
    await expect(
      page.locator('[data-topic-goal="interview-prep"]'),
    ).toBeVisible();
    await tabTo('[data-topic-goal="interview-prep"]');
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/goal\/interview-prep$/);
  });

  test("reduced motion turns off the reveal animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/review?mode=all");
    await expect(page.locator("article.review-card")).toBeVisible();
    await page.keyboard.press("Space");
    const block = page.locator(".answer-block").first();
    await expect(block).toBeVisible();
    expect(
      await block.evaluate(
        (element) => getComputedStyle(element).animationName,
      ),
    ).toBe("none");
  });

  test("an edit in the files is on screen in under two seconds", async ({
    page,
  }) => {
    await page.goto("/topic/architecture/backpressure");
    const marker = `Edited at ${String(Date.now())}`;
    await expect(page.locator("article.summary")).toBeVisible();
    const started = Date.now();
    const restore = await editFile(
      "content/architecture/backpressure/summary.md",
      (text) =>
        text.replace("## Mental model", `${marker}.\n\n## Mental model`),
    );
    try {
      await expect(page.locator("article.summary")).toContainText(marker, {
        timeout: 5_000,
      });
      const elapsed = Date.now() - started;
      console.log(`edit visible after ${String(elapsed)} ms`);
      expect(elapsed).toBeLessThan(2_000);
    } finally {
      await restore();
    }
  });

  test("due dates after a session equal a replay of the written log in Node", async ({
    page,
  }) => {
    await page.goto("/review?mode=all");
    const card = page.locator("article.review-card");
    await expect(card).toBeVisible();
    const rated: string[] = [];
    for (const key of ["3", "1", "4"]) {
      const item = (await card.getAttribute("data-item")) ?? "";
      rated.push(item);
      await page.keyboard.press("Space");
      await page.keyboard.press(key);
      await expect(card).not.toHaveAttribute("data-item", item);
    }
    const since = rated.length;
    await expect
      .poll(async () =>
        (await webEvents()).slice(-since).map((event) => event.item),
      )
      .toEqual(rated);
    await page.goto(`/browser?items=${rated.join(",")}`);
    const rows = page.locator("table.list tbody tr[data-item]");
    await expect(rows).toHaveCount(new Set(rated).size);
    const now = await page.evaluate(() => Date.now());
    const expected = await nodeDue(now);
    for (const item of new Set(rated))
      await expect(page.locator(`tr[data-item="${item}"]`)).toHaveAttribute(
        "data-due",
        String(expected.get(item)),
      );
  });

  test("replays 50k events over 5k cards in Chromium within five seconds", async ({
    page,
  }) => {
    // The app's own replay path, bundled for the browser from the built packages: core's browser entry,
    // srs and session, exactly what the app runs when it loads a log.
    const { build } = await import("esbuild");
    const dir = await mkdtemp(join(tmpdir(), "wastech-learn-bench-"));
    try {
      const entry = join(dir, "entry.js");
      await writeFile(
        entry,
        'export { createLogState, deckFromBundle, startSession } from "@wastech-learn/session";\nexport { createScheduler, seededRng } from "@wastech-learn/srs";\n',
      );
      const bundled = await build({
        entryPoints: [entry],
        bundle: true,
        write: false,
        format: "iife",
        globalName: "wl",
        platform: "browser",
        nodePaths: [
          fileURLToPath(new URL("../../../node_modules", import.meta.url)),
        ],
        logLevel: "silent",
      });
      await page.setContent("<!doctype html><title>replay</title>");
      await page.addScriptTag({ content: bundled.outputFiles[0]?.text ?? "" });
      const elapsed = await page.evaluate(async () => {
        interface Bench {
          createScheduler: (config: unknown) => Promise<unknown>;
          createLogState: (
            context: unknown,
            events: unknown[],
            now: Date,
          ) => unknown;
          seededRng: (seed: number) => () => number;
        }
        const wl = (window as unknown as { wl: Bench }).wl;
        const config = {
          timezone: "Europe/Warsaw",
          dayStartsAt: "04:00",
          srs: {
            scheduler: "ts-fsrs@6.0.1",
            model: "FSRS-7",
            desiredRetention: 0.9,
            maxIntervalDays: 365,
            learningSteps: ["1m", "10m"],
            relearningSteps: ["10m"],
            allowModelOverride: true,
            graduatingIntervalDays: 1,
            fuzz: true,
            weights: null,
          },
          limits: {
            default: { newPerDay: 10, reviewsPerDay: 150 },
            domains: {},
            sessionMinutes: 15,
            pauseNewWhenBacklogOver: 2,
          },
          leechThreshold: 8,
        };
        const random = wl.seededRng(2026);
        const start = Date.parse("2026-01-01T08:00:00.000Z");
        const day = 86_400_000;
        const events = Array.from({ length: 50_000 }, (_, index) => ({
          v: 1,
          id: `01K${String(index).padStart(23, "0")}`,
          ts: new Date(
            start + Math.floor((index / 50_000) * 360 * day),
          ).toISOString(),
          tz: "Europe/Warsaw",
          device: "desk1",
          writer: "web",
          kind: "review",
          item: `b${String(Math.floor(random() * 5_000)).padStart(7, "0")}:main`,
          rating: 1 + Math.floor(random() * 4),
          sched: "ts-fsrs@6.0.1/FSRS-7",
        }));
        const scheduler = await wl.createScheduler(config);
        const begun = performance.now();
        wl.createLogState(
          { scheduler, config },
          events,
          new Date(start + 365 * day),
        );
        return performance.now() - begun;
      });
      console.log(
        `replay of 50k events in Chromium: ${String(Math.round(elapsed))} ms`,
      );
      expect(elapsed).toBeLessThan(5_000);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
