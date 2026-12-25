import { describe, expect, it } from "vitest";
import {
  MUTATING_TOOLS,
  TOOL_INPUT_SCHEMAS,
  TOOL_NAMES,
  isToolName,
  toolInputJsonSchema,
} from "../src/index.js";

describe("MCP tool input schemas", () => {
  it("cover every tool of the MCP server, archive_package included", () => {
    expect([...TOOL_NAMES].sort()).toEqual(
      [
        "create_topic",
        "add_cards",
        "update_card",
        "save_summary",
        "save_translation",
        "save_materials",
        "save_terms",
        "remember_term",
        "save_diagram",
        "save_goal",
        "mark_exercise",
        "validate",
        "search",
        "import_package",
        "archive_package",
        "queue_status",
        "quiz_next",
        "reveal",
        "record_review",
        "undo_last",
        "goal_status",
      ].sort(),
    );
    expect(isToolName("suspend")).toBe(false);
  });

  it("require a requestId for a write and not for a dry run", () => {
    const card = {
      title: "T",
      type: "basic",
      bloom: "remember",
      grading: "self",
      status: "draft",
      question: "[X] Q?",
      answer: "A.",
    };
    const schema = TOOL_INPUT_SCHEMAS.add_cards;
    expect(
      schema.safeParse({ topic: "arch/flow", cards: [card], dryRun: true })
        .success,
    ).toBe(true);
    const write = schema.safeParse({ topic: "arch/flow", cards: [card] });
    expect(write.success).toBe(false);
    expect(write.error?.issues[0]?.path).toEqual(["requestId"]);
    expect(
      schema.safeParse({ topic: "arch/flow", cards: [card], requestId: "r-1" })
        .data?.origin,
    ).toBe("claude-code");
  });

  it("reject unknown fields, so a typo is reported instead of ignored", () => {
    expect(TOOL_INPUT_SCHEMAS.quiz_next.safeParse({ limt: 3 }).success).toBe(
      false,
    );
  });

  it("take a goal module only with its goal, in a quiz scope and in create_topic", () => {
    const scope = (value: Record<string, unknown>) =>
      TOOL_INPUT_SCHEMAS.quiz_next.safeParse({ scope: value }).success;
    expect(scope({ goal: "interview-prep", module: "runtime" })).toBe(true);
    expect(scope({ goal: "interview-prep", domain: "dotnet" })).toBe(true);
    expect(scope({ module: "runtime" })).toBe(false);
    const topic = {
      domain: "architecture",
      topic: "load-shedding",
      title: "Load shedding",
      lang: "en",
      familiarity: "new",
      keyIdea: "Drop some requests on purpose.",
      dryRun: true,
    };
    const create = (extra: Record<string, unknown>) =>
      TOOL_INPUT_SCHEMAS.create_topic.safeParse({ ...topic, ...extra }).success;
    expect(create({})).toBe(true);
    expect(create({ goal: "interview-prep", module: "runtime" })).toBe(true);
    expect(create({ goal: "interview-prep" })).toBe(false);
    expect(create({ module: "runtime" })).toBe(false);
  });

  it("address an exercise by its place from zero and its text, ticking by default", () => {
    expect(
      TOOL_INPUT_SCHEMAS.mark_exercise.parse({
        goal: "interview-prep",
        module: "runtime",
        index: 0,
        text: "  Walk through a bounded channel ",
        requestId: "m-1",
      }),
    ).toMatchObject({
      index: 0,
      text: "Walk through a bounded channel",
      done: true,
    });
    expect(
      TOOL_INPUT_SCHEMAS.mark_exercise.safeParse({
        goal: "interview-prep",
        module: "runtime",
        index: 0,
        text: "Walk through a bounded channel",
      }).success,
    ).toBe(false);
  });

  it("cap a quiz batch at ten items and default to five", () => {
    expect(TOOL_INPUT_SCHEMAS.quiz_next.safeParse({ limit: 11 }).success).toBe(
      false,
    );
    expect(TOOL_INPUT_SCHEMAS.quiz_next.parse({})).toEqual({
      limit: 5,
      mode: "review",
    });
  });

  it("require alt text for a diagram", () => {
    const result = TOOL_INPUT_SCHEMAS.save_diagram.safeParse({
      topic: "arch/flow",
      name: "flow",
      format: "mermaid",
      source: "flowchart LR\n  A --> B",
      alt: " ",
      dryRun: true,
    });
    expect(result.error?.issues[0]?.path).toEqual(["alt"]);
  });

  it("publish defaults as optional in the JSON Schema clients see", () => {
    const schema = toolInputJsonSchema("quiz_next");
    expect(schema).toMatchObject({
      type: "object",
      properties: { limit: { maximum: 10 } },
    });
    expect(schema.required ?? []).toEqual([]);
    for (const name of MUTATING_TOOLS) {
      expect(Object.keys(toolInputJsonSchema(name).properties ?? {})).toContain(
        "requestId",
      );
    }
  });
});
