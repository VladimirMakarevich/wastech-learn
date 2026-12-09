import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.js";

const FOUNDATIONS = "goals/interview-prep/modules/01-foundations.md";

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
    await expect(active).toHaveCount(2);
    expect(
      await active.evaluateAll((rows) =>
        rows.map((row) => row.getAttribute("data-goal")),
      ),
    ).toEqual(["interview-prep", "polish-b1"]);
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
