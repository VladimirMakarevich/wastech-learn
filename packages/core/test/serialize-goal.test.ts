import { describe, expect, it } from "vitest";
import {
  readDocument,
  withAddedExercises,
  withExerciseMark,
  withFrontMatterValue,
  withModuleLinks,
  withModuleTopics,
  writeDocument,
  type ContentDocument,
} from "../src/index.js";
import { exerciseItems } from "../src/parse/goals.js";

const MODULE = [
  "---",
  "phase: core",
  "status: active",
  "---",
  "",
  "# Runtime",
  "",
  "## Outcome",
  "",
  "I can explain `await`.",
  "",
  "## Exercises",
  "",
  "- A note, not an exercise",
  "- [ ] Walk through a bounded **channel**",
  "  - a nested note",
  "- [x] Explain the thread pool (2026-12-01)",
  "- [X] Defend the choice",
  "",
].join("\n");

const doc = (text: string = MODULE): ContentDocument => {
  const parsed = readDocument(text);
  if (parsed === undefined) throw new Error("no front matter");
  return parsed;
};

const mark = (
  index: number,
  text: string,
  done: boolean,
  document: ContentDocument = doc(),
): string | undefined => {
  const edited = withExerciseMark(document, {
    index,
    text,
    done,
    date: "2026-12-09",
  });
  return edited === undefined ? undefined : writeDocument(edited);
};

describe("ticking an exercise", () => {
  it("ticks an open exercise with the date and keeps its notes", () => {
    const text = mark(0, "Walk through a bounded **channel**", true);
    expect(text).toBe(
      MODULE.replace(
        "- [ ] Walk through a bounded **channel**",
        "- [x] Walk through a bounded **channel** (2026-12-09)",
      ),
    );
  });

  it("unticks a done exercise and drops its date, and ticking again gives the new date", () => {
    const unticked = mark(1, "Explain the thread pool", false);
    expect(unticked).toContain("- [ ] Explain the thread pool\n");
    expect(mark(1, "Explain the thread pool", true, doc(unticked))).toBe(
      MODULE.replace("(2026-12-01)", "(2026-12-09)"),
    );
  });

  it("unticks an item ticked by hand with a capital X and no date", () => {
    expect(mark(2, "Defend the choice", false)).toContain(
      "- [ ] Defend the choice\n",
    );
  });

  it("leaves an exercise already in the asked state as it is, date included", () => {
    expect(mark(1, "Explain the thread pool", true)).toBe(MODULE);
  });

  it("refuses another text or a place with no exercise", () => {
    expect(mark(0, "Walk through a channel", true)).toBeUndefined();
    expect(mark(3, "Anything", true)).toBeUndefined();
    expect(
      mark(0, "x", true, doc(MODULE.replace("## Exercises", "## Notes"))),
    ).toBeUndefined();
  });
});

const INLINE = [
  "---",
  "phase: core",
  "status: active",
  "---",
  "",
  "# Runtime",
  "",
  "## Exercises",
  "",
  "- [ ] `kubectl` drill",
  "- [ ] **Bold** start",
  "- [ ] [Link](https://example.test) start",
  "- [x] `done` with code (2026-12-01)",
  "",
].join("\n");

describe("exercises that open with inline markup", () => {
  it("read without the checkbox and without the date", () => {
    const section = doc(INLINE).sections.find(
      (candidate) => candidate.name === "Exercises",
    );
    expect(
      exerciseItems(section?.markdown ?? "").map((item) => [
        item.text,
        item.done,
        item.doneOn,
      ]),
    ).toEqual([
      ["`kubectl` drill", false, undefined],
      ["**Bold** start", false, undefined],
      ["[Link](https://example.test) start", false, undefined],
      ["`done` with code", true, "2026-12-01"],
    ]);
  });

  it("tick and untick back to the same bytes", () => {
    const texts = [
      "`kubectl` drill",
      "**Bold** start",
      "[Link](https://example.test) start",
    ];
    texts.forEach((text, index) => {
      const ticked = mark(index, text, true, doc(INLINE));
      expect(ticked).toBe(
        INLINE.replace(`- [ ] ${text}`, `- [x] ${text} (2026-12-09)`),
      );
      expect(mark(index, text, false, doc(ticked))).toBe(INLINE);
    });
    expect(mark(3, "`done` with code", false, doc(INLINE))).toBe(
      INLINE.replace(
        "- [x] `done` with code (2026-12-01)",
        "- [ ] `done` with code",
      ),
    );
  });
});

describe("save_goal edits", () => {
  const TOPICS = [
    "---",
    "phase: core",
    "# planned after the interview",
    "topics:",
    "  - dotnet/async-await # captured",
    '  - { path: architecture/evals, title: "Evals: offline" }',
    "status: active",
    "---",
    "",
    "# Runtime",
    "",
  ].join("\n");

  it("adds and takes out topics and keeps the entries that stay as written", () => {
    const edited = withModuleTopics(
      doc(TOPICS),
      ["architecture/backpressure", "dotnet/async-await"],
      ["architecture/evals"],
    );
    expect(writeDocument(edited)).toBe(
      TOPICS.replace(
        '  - { path: architecture/evals, title: "Evals: offline" }\n',
        "  - architecture/backpressure\n",
      ),
    );
  });

  it("turns an empty or missing topics key into a block list", () => {
    const empty = doc("---\nphase: core\ntopics: []\nstatus: active\n---\n");
    expect(
      withModuleTopics(empty, [{ path: "a/b", title: "A: b" }], []).frontMatter,
    ).toBe(
      'phase: core\ntopics:\n  - { path: a/b, title: "A: b" }\nstatus: active',
    );
    const missing = doc("---\nphase: core\n---\n");
    expect(withModuleTopics(missing, ["a/b"], []).frontMatter).toBe(
      "phase: core\ntopics:\n  - a/b",
    );
    expect(withModuleTopics(missing, [], ["a/b"])).toBe(missing);
  });

  it("appends exercises to the list, skips one already there and keeps marks", () => {
    const edited = withAddedExercises(doc(), [
      "Defend the choice",
      "Explain  backpressure",
      "Explain backpressure",
    ]);
    expect(writeDocument(edited)).toBe(
      MODULE.replace(
        "- [X] Defend the choice\n",
        "- [X] Defend the choice\n- [ ] Explain backpressure\n",
      ),
    );
    const afterNote = doc(
      "---\nphase: core\n---\n\n## Outcome\n\n## Exercises\n\nA note.\n",
    );
    expect(
      writeDocument(withAddedExercises(afterNote, ["Do it"])).endsWith(
        "A note.\n\n- [ ] Do it\n",
      ),
    ).toBe(true);
  });

  it("refreshes a module's link title in place and appends a new link", () => {
    const passport = doc(
      [
        "---",
        "title: T",
        "---",
        "",
        "## Modules",
        "",
        "- [Foundations](./modules/01-foundations.md)",
        "- [Runtime](./modules/02-runtime.md) - the core",
        "",
      ].join("\n"),
    );
    const edited = withModuleLinks(passport, "goals/prep/index.md", [
      {
        title: "Runtime $1 [fast]",
        file: "goals/prep/modules/02-runtime.md",
      },
      { title: "Evals", file: "goals/prep/modules/05-evals.md" },
    ]);
    expect(edited.sections[0]?.markdown).toBe(
      [
        "- [Foundations](./modules/01-foundations.md)",
        "- [Runtime $1 \\[fast\\]](./modules/02-runtime.md) - the core",
        "- [Evals](modules/05-evals.md)",
      ].join("\n"),
    );
  });

  it("passes over a hand-written link with a bare % instead of throwing", () => {
    const passport = doc(
      [
        "---",
        "title: T",
        "---",
        "",
        "## Modules",
        "",
        "- [Notes](100%.md)",
        "",
      ].join("\n"),
    );
    const edited = withModuleLinks(passport, "goals/prep/index.md", [
      { title: "Evals", file: "goals/prep/modules/05-evals.md" },
    ]);
    expect(edited.sections[0]?.markdown).toBe(
      ["- [Notes](100%.md)", "- [Evals](modules/05-evals.md)"].join("\n"),
    );
  });

  it("reads the whole topics list across a blank line and a comment inside it", () => {
    const text = [
      "---",
      "phase: core",
      "topics:",
      "  - a/one",
      "",
      "# planned later",
      "  - a/two",
      "status: active",
      "---",
      "",
    ].join("\n");
    const removed = withModuleTopics(doc(text), [], ["a/two"]);
    expect(removed.frontMatter).not.toContain("a/two");
    expect(removed.frontMatter).toMatch(/status: active$/);
    const added = withModuleTopics(doc(text), ["a/two", "a/three"], []);
    expect(added.frontMatter.match(/a\/two/g)).toHaveLength(1);
    expect(added.frontMatter).toContain("  - a/three\nstatus: active");
  });

  it("keeps list items at column 0 when the author wrote them there", () => {
    const text = "---\ntopics:\n- a/one\nstatus: active\n---\n";
    expect(withModuleTopics(doc(text), ["a/two"], []).frontMatter).toBe(
      "topics:\n- a/one\n- a/two\nstatus: active",
    );
  });

  it("keeps a scalar key's comments and the next key's leading comment when it is replaced", () => {
    const text =
      "---\nphase: core\n  # old phase\n\n# the status\nstatus: active\n---\n";
    expect(withFrontMatterValue(doc(text), "phase", "start").frontMatter).toBe(
      "phase: start\n\n# the status\nstatus: active",
    );
  });
});
