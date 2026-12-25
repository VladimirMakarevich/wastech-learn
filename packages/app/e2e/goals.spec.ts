import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { contentRoot } from "./content.js";
import { expect, test } from "./fixtures.js";

const FOUNDATIONS = "goals/interview-prep/modules/01-foundations.md";
const RUNTIME = "goals/interview-prep/modules/02-runtime.md";
const PREP_PASSPORT = "goals/interview-prep/index.md";
const POLISH_PASSPORT = "goals/polish-b1/index.md";
const EXERCISE = "Walk through a bounded channel in a small console app";

const read = (file: string): Promise<string> =>
  readFile(join(contentRoot(), file), "utf8");

/**
 * Runs a scenario that writes goal files through the app and puts their text back afterwards byte for
 * byte, so the scenarios after it see the copy as it was.
 */
const restoring = async (
  files: readonly string[],
  run: () => Promise<void>,
): Promise<void> => {
  const before = await Promise.all(files.map(read));
  try {
    await run();
  } finally {
    await Promise.all(
      files.map((file, index) =>
        writeFile(join(contentRoot(), file), before[index] ?? ""),
      ),
    );
  }
};

/** Today as the server dates a tick: the calendar day in the copy's study timezone. */
const today = async (): Promise<string> => {
  const config = JSON.parse(await read("learn.config.json")) as {
    timezone: string;
  };
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: config.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

/** Catches `vscode://` links and clipboard writes instead of handing them to the OS. */
const catchHandOffs = (page: Page) =>
  page.addInitScript(() => {
    const opened: string[] = [];
    const copied: string[] = [];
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
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) => {
          copied.push(text);
          return Promise.resolve();
        },
      },
    });
    Object.assign(window, { opened, copied });
  });

const handedOff = (
  page: Page,
): Promise<{ opened: string[]; copied: string[] }> =>
  page.evaluate(() => {
    const target = window as unknown as { opened: string[]; copied: string[] };
    return { opened: target.opened, copied: target.copied };
  });

const contentPath = async (page: Page): Promise<string> =>
  (
    (await (await page.request.get("/api/status")).json()) as {
      contentPath: string;
    }
  ).contentPath;

test.describe("goals", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("wastech-learn.lang", "en");
    });
  });

  test("the list shows the active goals first and keeps done and archived ones behind a button", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Goals" }).click();
    await expect(page).toHaveURL(/\/goals$/);
    const active = page.locator('[data-goal-group="active"] [data-goal]');
    await expect(active).toHaveCount(4);
    expect(
      await active.evaluateAll((rows) =>
        rows.map((row) => row.getAttribute("data-goal")),
      ),
    ).toEqual([
      "interview-prep",
      "english-interview",
      "polish-b1",
      "team-talk",
    ]);
    await expect(active.first()).toContainText("in focus");
    await expect(active.first()).toContainText("of 3 topics");
    await expect(page.locator('[data-goal-group="draft"]')).toHaveCount(0);
    const more = page.locator("[data-show-rest]");
    await expect(more).toHaveText("Show 2 more");
    await expect(
      page.locator('[data-goal-group="rest"] [data-goal]'),
    ).toHaveCount(0);
    await more.click();
    await expect(
      page.locator('[data-goal-group="rest"] [data-goal]'),
    ).toHaveCount(2);
    expect(
      await page
        .locator('[data-goal-group="rest"] [data-goal]')
        .evaluateAll((rows) =>
          rows.map((row) => row.getAttribute("data-goal")),
        ),
    ).toEqual(["old-exam", "archived-plan"]);
    await active.first().click();
    await expect(page).toHaveURL(/\/goal\/interview-prep$/);
  });

  test("the Roadmap shows the steps, the notes, the phases and the chosen module", async ({
    page,
  }) => {
    await page.goto("/goal/interview-prep");
    const steps = page.locator("[data-goal-steps] li");
    await expect(steps).toHaveText([
      "Next: capture the topic “Capacity estimation” · Foundations",
      "Alongside: exercise “Mock interview: defend the design of a rate limiter” · Defense",
    ]);
    for (const [note, text] of [
      ["why", "backend interview"],
      ["ready-when", "capacity of a simple service"],
      ["rhythm", "Twenty minutes"],
    ] as const) {
      const details = page.locator(`[data-goal-note="${note}"]`);
      await expect(details.locator(".md")).toBeHidden();
      await details.locator("summary").click();
      await expect(details.locator(".md")).toContainText(text);
    }
    expect(
      await page
        .locator("[data-phase]")
        .evaluateAll((phases) =>
          phases.map((phase) => phase.getAttribute("data-phase")),
        ),
    ).toEqual(["start", "core", "weekly"]);
    const core = page.locator('[data-phase="core"] [data-module]');
    expect(
      await core.evaluateAll((rows) =>
        rows.map((row) => [
          row.getAttribute("data-module"),
          row.classList.contains("draft"),
        ]),
      ),
    ).toEqual([
      ["runtime", false],
      ["ai-systems", true],
    ]);

    // A planned topic is a dashed ring; a captured topic without answers would be a solid outline.
    const planned = page.locator(
      '[data-module="foundations"] [data-topic-point="architecture/capacity-estimation"]',
    );
    await expect(planned).toHaveClass(/\bplanned\b/);
    await expect(planned).not.toHaveClass(/\bnew\b/);
    expect(
      await planned.evaluate(
        (point) => getComputedStyle(point, "::before").borderTopStyle,
      ),
    ).toBe("dashed");

    const panel = page.locator("[data-module-panel]");
    await expect(panel).toHaveAttribute("data-panel-module", "foundations");
    await page.locator('[data-module="runtime"]').click();
    await expect(panel).toHaveAttribute("data-panel-module", "runtime");
    await expect(panel.locator("[data-panel-outcome]")).toContainText(
      "bounded channel slows a producer down",
    );
    expect(
      await panel
        .locator("[data-panel-topic]")
        .evaluateAll((rows) =>
          rows.map((row) => row.getAttribute("data-panel-topic")),
        ),
    ).toEqual(["dotnet/async-await", "architecture/backpressure"]);
    await expect(panel.locator("[data-panel-exercises] li")).toContainText([
      "Walk through a bounded channel in a small console app",
    ]);

    // The arrows walk the modules in the order of the list.
    await page.keyboard.press("ArrowDown");
    await expect(panel).toHaveAttribute("data-panel-module", "ai-systems");
    await expect(page.locator('[data-module="ai-systems"]')).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(panel).toHaveAttribute("data-panel-module", "foundations");
    // From a link in the panel the arrows stay with the page.
    await panel
      .locator('[data-panel-topic="architecture/backpressure"]')
      .focus();
    await page.keyboard.press("ArrowDown");
    await expect(panel).toHaveAttribute("data-panel-module", "foundations");
  });

  test("a captured topic opens on Topic, a planned one copies its capture command, Shift+E opens the module", async ({
    page,
  }) => {
    await catchHandOffs(page);
    await page.goto("/goal/interview-prep");
    const panel = page.locator("[data-module-panel]");
    await expect(panel).toHaveAttribute("data-panel-module", "foundations");

    await panel
      .locator(
        '[data-panel-topic="architecture/capacity-estimation"] [data-copy-capture]',
      )
      .click();
    await expect(page.locator(".toast")).toContainText("Copied");
    const root = await contentPath(page);
    await page.keyboard.press("Shift+E");
    expect(await handedOff(page)).toEqual({
      copied: [
        "/learn-capture architecture/capacity-estimation goal=interview-prep module=foundations",
      ],
      opened: [`vscode://file${root}/${FOUNDATIONS}`],
    });

    await panel
      .locator('[data-panel-topic="architecture/backpressure"]')
      .click();
    await expect(page).toHaveURL(/\/topic\/architecture\/backpressure$/);
  });

  test("a goal that is not in the content leads back to the list", async ({
    page,
  }) => {
    await page.goto("/goal/not-a-goal");
    await expect(page.locator("[data-goal-missing]")).toBeVisible();
    await page.getByRole("link", { name: "All goals" }).click();
    await expect(page).toHaveURL(/\/goals$/);
  });
});

test.describe("goal actions", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("wastech-learn.lang", "en");
    });
  });

  test("an exercise is ticked with today's date and unticked again, and the screen follows without a reload", async ({
    page,
  }) => {
    await restoring([RUNTIME], async () => {
      await page.goto("/goal/interview-prep");
      await page.locator('[data-module="runtime"]').click();
      const panel = page.locator("[data-module-panel]");
      await expect(panel).toHaveAttribute("data-panel-module", "runtime");
      const row = panel.locator('[data-exercise="0"]');
      const box = row.getByRole("checkbox", { name: EXERCISE });
      await expect(box).not.toBeChecked();
      await expect(row).toContainText("to do");

      // From the keyboard: the box keeps the focus through the write and the rebuilt screen.
      await box.focus();
      await page.keyboard.press("Space");
      const date = await today();
      await expect
        .poll(() => read(RUNTIME))
        .toContain(`- [x] ${EXERCISE} (${date})`);
      await expect(row).toContainText("done");
      await expect(row).toHaveClass(/\bdone\b/);
      await expect(box).toBeChecked();
      await expect(
        page.locator('[data-module="runtime"] .t-meta'),
      ).toContainText("1 of 1 exercise");
      await expect(box).toBeFocused();

      // The exercise's text is its label: a click on it toggles the box.
      await row.locator("label").click();
      await expect.poll(() => read(RUNTIME)).toContain(`- [ ] ${EXERCISE}\n`);
      expect(await read(RUNTIME)).not.toContain(date);
      await expect(row).toContainText("to do");
      await expect(box).not.toBeChecked();
    });
  });

  test("the focus moves to another goal in one write, leaves Home without a goal line when taken off, and comes back", async ({
    page,
  }) => {
    await restoring([PREP_PASSPORT, POLISH_PASSPORT], async () => {
      await page.goto("/");
      const line = page.locator("[data-home-goal]");
      await expect(line).toContainText("Interview prep");
      await expect(line.locator("[data-home-goal-meta]")).toHaveText(
        "2 of 3 topics · next: capture “Capacity estimation”",
      );

      await page.goto("/goal/polish-b1");
      await page.locator('[data-goal-focus="set"]').focus();
      await page.keyboard.press("Enter");
      await expect(page.locator(".toast")).toContainText("In focus");
      await expect(page.locator('[data-goal-focus="unset"]')).toBeVisible();
      // The same button now takes the focus back, and the keyboard is still on it.
      await expect(page.locator('[data-goal-focus="unset"]')).toBeFocused();
      await expect.poll(() => read(POLISH_PASSPORT)).toMatch(/^focus: true$/m);
      expect(await read(PREP_PASSPORT)).not.toMatch(/^focus:/m);

      await page.getByRole("link", { name: "Home" }).click();
      await expect(line).toContainText("Polski B1");

      await page.goto("/goal/polish-b1");
      await page.locator('[data-goal-focus="unset"]').click();
      await expect(page.locator('[data-goal-focus="set"]')).toBeVisible();
      await expect.poll(() => read(POLISH_PASSPORT)).not.toMatch(/^focus:/m);
      await page.getByRole("link", { name: "Home" }).click();
      await expect(
        page.locator('[data-screen="home"] section.today'),
      ).toBeVisible();
      await expect(line).toHaveCount(0);

      await page.goto("/goal/interview-prep");
      await page.locator('[data-goal-focus="set"]').click();
      await expect(page.locator('[data-goal-focus="unset"]')).toBeVisible();
      await page.getByRole("link", { name: "Home" }).click();
      await expect(line).toContainText("Interview prep");
    });
  });

  test("a done or an archived goal offers no focus", async ({ page }) => {
    for (const slug of ["old-exam", "archived-plan"]) {
      await page.goto(`/goal/${slug}`);
      await expect(page.locator("[data-goal-steps]")).toBeVisible();
      await expect(page.locator("[data-goal-focus]")).toHaveCount(0);
    }
  });

  test("an exercise edited in the file after the screen opened is not ticked, and the box follows the file", async ({
    page,
  }) => {
    await restoring([RUNTIME], async () => {
      // No change notices reach the page, so it still shows the old text when it ticks.
      await page.route("**/api/changes", (route) =>
        route.fulfill({
          status: 200,
          contentType: "text/event-stream",
          body: ": held\n\n",
        }),
      );
      await page.goto("/goal/interview-prep");
      await page.locator('[data-module="runtime"]').click();
      const row = page.locator('[data-module-panel] [data-exercise="0"]');
      const box = row.getByRole("checkbox");
      await expect(box).not.toBeChecked();
      const edited = (await read(RUNTIME)).replace(
        EXERCISE,
        "Walk through an unbounded channel",
      );
      await writeFile(join(contentRoot(), RUNTIME), edited);
      await box.click();
      await expect(page.locator(".toast")).toContainText(
        "edited in the file meanwhile",
      );
      await expect(box).not.toBeChecked();
      expect(await read(RUNTIME)).toBe(edited);
      await expect(row).toContainText("Walk through an unbounded channel");
    });
  });

  test("Topic names the goals and modules it is part of, each a way to the Roadmap", async ({
    page,
  }) => {
    await page.goto("/topic/architecture/backpressure");
    const badge = page.locator('[data-topic-goal="interview-prep"]');
    await expect(badge).toHaveText("Interview prep · modules 1, 2");
    await expect(page.locator("[data-topic-goal]")).toHaveCount(3);
    await badge.click();
    await expect(page).toHaveURL(/\/goal\/interview-prep$/);

    await page.goto("/topic/lang-pl/w-restauracji");
    await expect(page.locator('[data-topic-goal="polish-b1"]')).toHaveText(
      "Polski B1 · module 1",
    );
  });
});
