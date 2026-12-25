import {
  formatFinding,
  type CheckResult,
  type Finding,
} from "@wastech-learn/core";
import type { CommandContext } from "./context.js";

const FOLLOWED_STATUSES: ReadonlySet<string> = new Set(["active", "draft"]);

/**
 * Prints findings grouped by file, one line each: line, severity, rule, message. The rule id stays in
 * English in every language so it can be searched for and matched in CI logs.
 */
export const printFindings = (
  ctx: CommandContext,
  findings: readonly Finding[],
): void => {
  if (findings.length === 0) return;
  const ruleWidth = Math.max(
    ...findings.map((finding) => finding.ruleId.length),
  );
  let file: string | undefined;
  for (const finding of findings) {
    if (finding.file !== file) {
      if (file !== undefined) ctx.io.out("");
      file = finding.file;
      ctx.io.out(file);
    }
    const line = finding.line === undefined ? "" : String(finding.line);
    ctx.io.out(
      `  ${line.padStart(4)}  ${finding.severity.padEnd(7)}  ${finding.ruleId.padEnd(ruleWidth)}  ${formatFinding(ctx.lang, finding)}`,
    );
  }
};

export const printSummary = (
  ctx: CommandContext,
  findings: readonly Finding[],
): void => {
  const files = new Set(findings.map((finding) => finding.file)).size;
  const errors = findings.filter(
    (finding) => finding.severity === "error",
  ).length;
  const warnings = findings.length - errors;
  ctx.io.out(
    ctx.t("cli.check.summary", {
      files: ctx.t("count.files", { count: files }),
      errors: ctx.t("count.errors", { count: errors }),
      warnings: ctx.t("count.warnings", { count: warnings }),
    }),
  );
};

/**
 * The "Goals" block: topics a plan names that the content does not have yet. It is a list, not a finding,
 * so a plan ahead of the content never fails a run. Only active and draft goals are followed, so with
 * none of them there is nothing to say and the block is left out.
 */
export const printPlannedTopics = (
  ctx: CommandContext,
  result: Pick<CheckResult, "model" | "plannedTopics">,
): void => {
  const followed = result.model.goals.some((goal) =>
    FOLLOWED_STATUSES.has(goal.index.frontMatter.status),
  );
  if (!followed) return;
  ctx.io.out("");
  if (result.plannedTopics.length === 0) {
    ctx.io.out(ctx.t("cli.check.goals.captured"));
    return;
  }
  ctx.io.out(ctx.t("cli.check.goals.planned"));
  for (const { goal, topics } of result.plannedTopics) {
    ctx.io.out(
      `  ${ctx.t("cli.check.goals.goal", {
        goal,
        topics: ctx.t("count.topics", { count: topics.length }),
      })}`,
    );
    for (const topic of topics) ctx.io.out(`    ${topic}`);
  }
};

/**
 * What still has no second language, one line per topic: the parts of the topic and the ids of its cards.
 * The ids are spelled out because the translation is written card by card from this list.
 */
export const printWithoutSecondLang = (
  ctx: CommandContext,
  { withoutSecondLang }: Pick<CheckResult, "withoutSecondLang">,
): void => {
  if (withoutSecondLang.length === 0) return;
  ctx.io.out("");
  ctx.io.out(ctx.t("cli.check.second-lang"));
  for (const { topic, parts, cards } of withoutSecondLang)
    ctx.io.out(
      `  ${ctx.t("cli.check.second-lang.topic", { topic, missing: [...parts, ...cards].join(", ") })}`,
    );
};
