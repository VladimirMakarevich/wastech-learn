import { rm } from "node:fs/promises";
import { join } from "node:path";
import { contentRoot, webEvents } from "./content.js";
import { expect, test } from "./fixtures.js";
import { git } from "./git.js";

const TOPIC = "/topic/architecture/backpressure";
const DIR = "content/architecture/backpressure";

test.describe("glossary", () => {
  test("lists a topic's terms, filters them and flips them as cards without writing", async ({
    page,
  }) => {
    const before = (await webEvents()).length;
    const writes: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET") writes.push(request.url());
    });

    await page.goto(TOPIC);
    // The labels below are the English ones; the copy's config starts the app in Russian.
    await page
      .locator(".lang-switch")
      .getByRole("button", { name: "EN" })
      .click();
    await expect(page.locator("[data-topic-glossary-terms]")).toContainText(
      "Bounded buffer",
    );
    await page.keyboard.press("t");
    await expect(page).toHaveURL(/\/glossary$/);

    const rows = page.locator("[data-glossary-row]");
    await expect(rows).toHaveCount(4);
    await expect(page.locator("[data-glossary-count]")).toHaveText(
      /4 terms · 1 in review/,
    );
    await expect(
      page.locator('[data-glossary-row="Backpressure"] [data-glossary-card]'),
    ).toBeVisible();

    await page.locator("[data-glossary-search]").fill("dropped");
    await expect(rows).toHaveCount(1);
    await expect(rows).toHaveAttribute("data-glossary-row", "Bounded buffer");
    await page.locator("[data-glossary-search]").fill("");
    await page.getByRole("button", { name: "buzzwords" }).click();
    await expect(rows).toHaveCount(1);
    await page.getByRole("button", { name: "All", exact: true }).click();
    await page.getByRole("button", { name: "A-Z" }).click();
    await expect(rows.first()).toHaveAttribute(
      "data-glossary-row",
      "Backpressure",
    );
    await expect(rows.nth(1)).toHaveAttribute(
      "data-glossary-row",
      "Bounded buffer",
    );
    await page.getByRole("button", { name: "As learned" }).click();

    await page.keyboard.press("v");
    const card = page.locator("article.glossary-card");
    const counter = page.locator("[data-glossary-counter]");
    await expect(counter).toHaveText("1 / 4");
    await expect(card).toHaveAttribute("data-glossary-term", "Backpressure");
    await expect(card.locator("[data-glossary-back-side]")).toHaveCount(0);
    await page.keyboard.press("Space");
    await expect(card.locator("[data-glossary-back-side]")).toContainText(
      "slow down",
    );
    await page.keyboard.press("Space");
    await expect(counter).toHaveText("2 / 4");
    await page.keyboard.press("d");
    await expect(card.locator(".question")).toContainText("request(n)");
    await page.keyboard.press("Space");
    await expect(card.locator("[data-glossary-back-side]")).toContainText(
      "Demand",
    );
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("[data-glossary-done]")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(new RegExp(`${TOPIC}$`));
    expect(writes).toEqual([]);
    expect((await webEvents()).length).toBe(before);
    await page
      .locator(".lang-switch")
      .getByRole("button", { name: "RU" })
      .click();
  });

  test("remembers a term as a card linked from the glossary", async ({
    page,
  }) => {
    await page.goto(`${TOPIC}/glossary`);
    const row = page.locator('[data-glossary-row="Reactive"]');
    try {
      await row.locator("[data-glossary-remember]").click();
      const link = row.locator("[data-glossary-card]");
      await expect(link).toBeVisible();
      await expect(page.locator(".toast")).toContainText("Reactive");
      await link.click();
      await expect(page).toHaveURL(/\/browser\?items=[0-9a-z]{8}:fwd/);
      await expect(page.locator("table.list tbody tr")).toHaveCount(2);
    } finally {
      const root = contentRoot();
      const untracked = await git(
        root,
        "ls-files",
        "--others",
        "--exclude-standard",
        "--",
        `${DIR}/cards`,
      );
      for (const file of untracked.split("\n").filter((line) => line !== ""))
        await rm(join(root, file));
      await git(
        root,
        "checkout",
        "--",
        `${DIR}/index.md`,
        `${DIR}/glossary.md`,
      );
    }
  });

  test("shows every topic's terms behind the Cards tab and a goal module's terms", async ({
    page,
  }) => {
    await page.goto("/browser");
    await page.locator("[data-browser-terms]").click();
    await expect(page).toHaveURL(/\/glossary$/);
    await expect(page.locator('a.nav-item[href="/browser"]')).toHaveClass(
      /active/,
    );
    await expect(page.locator("[data-glossary-row]")).toHaveCount(7);
    await page
      .locator('[data-glossary-filter="topic"]')
      .selectOption("dotnet/async-await");
    await expect(page.locator("[data-glossary-row]")).toHaveCount(3);

    await page.goto("/goal/interview-prep");
    await page.locator("[data-goal-glossary]").click();
    await expect(page).toHaveURL(/\/goal\/interview-prep\/glossary$/);
    await expect(page.locator("[data-glossary-row]").first()).toBeVisible();
  });
});
