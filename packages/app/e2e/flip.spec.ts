import { webEvents } from "./content.js";
import { expect, test } from "./fixtures.js";

const TOPIC = "/topic/architecture/backpressure";

test.describe("quick review", () => {
  test("shows every card with its answer, in order and shuffled, and writes nothing", async ({
    page,
  }) => {
    const before = (await webEvents()).length;
    const writes: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET") writes.push(request.url());
    });

    await page.goto(TOPIC);
    await page.locator("[data-flip]").click();
    await expect(page).toHaveURL(/\/topic\/architecture\/backpressure\/flip$/);

    const counter = page.locator("[data-flip-counter]");
    const card = page.locator("article.flip-card");
    await expect(counter).toHaveText("1 / 10");
    await expect(card.locator(".question")).not.toBeEmpty();
    await expect(card.locator(".answer-block")).toBeVisible();

    const inOrder: string[] = [];
    for (let i = 0; i < 10; i++) {
      await expect(counter).toHaveText(`${String(i + 1)} / 10`);
      inOrder.push((await card.getAttribute("data-card")) ?? "");
      await page.keyboard.press("ArrowRight");
    }
    await expect(page.locator("[data-flip-done]")).toBeVisible();
    expect(inOrder).toEqual([...inOrder].sort());

    await page.keyboard.press("r");
    await expect(counter).toHaveText("1 / 10");
    await page.keyboard.press("ArrowLeft");
    await expect(counter).toHaveText("1 / 10");

    // The cloze card reads as plain text: no gap is hidden behind a placeholder.
    await page.keyboard.press("End");
    await expect(counter).toHaveText("10 / 10");
    await page.keyboard.press("Home");
    await expect(counter).toHaveText("1 / 10");
    for (let i = 0; i < 10; i++) {
      await expect(counter).toHaveText(`${String(i + 1)} / 10`);
      if ((await card.getAttribute("data-card")) === "2by9881r") break;
      await page.keyboard.press("ArrowRight");
    }
    await expect(card.locator(".question .cloze-filled").first()).toBeVisible();
    await expect(card.locator(".question span.cloze")).toHaveCount(0);

    await page.keyboard.press("s");
    await expect(
      page.locator(".flip-head .segmented button").nth(1),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(counter).toHaveText("1 / 10");
    const shuffled: string[] = [];
    for (let i = 0; i < 10; i++) {
      await expect(counter).toHaveText(`${String(i + 1)} / 10`);
      shuffled.push((await card.getAttribute("data-card")) ?? "");
      await page.keyboard.press("Space");
    }
    expect([...shuffled].sort()).toEqual(inOrder);

    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/topic\/architecture\/backpressure$/);

    expect(writes).toEqual([]);
    expect((await webEvents()).length).toBe(before);
  });

  test("opens from the topic with f", async ({ page }) => {
    await page.goto(TOPIC);
    await expect(page.locator("[data-flip]")).toBeVisible();
    await page.keyboard.press("f");
    await expect(page.locator("[data-flip-counter]")).toHaveText("1 / 10");
  });
});
