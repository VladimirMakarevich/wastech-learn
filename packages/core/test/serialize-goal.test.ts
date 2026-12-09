import { describe, expect, it } from "vitest";
import {
  readDocument,
  withExerciseMark,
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
