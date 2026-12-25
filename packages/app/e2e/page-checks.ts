import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect } from "./fixtures.js";

/** Fails on any serious or critical WCAG A or AA violation on the page as it is now. */
export const axeClean = async (page: Page, where: string): Promise<void> => {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // A side panel's focus trap has two wrap-around anchors, hidden yet focusable by the CDK's design.
    .exclude(".cdk-focus-trap-anchor")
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

/** How many pixels the page is wider than the window; zero or less when nothing scrolls sideways. */
export const horizontalOverflow = async (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
