import { describe, expect, it } from "vitest";
import { topicGoals } from "../src/app/screens/topic/topic-goals";
import { goal, module, PREP } from "./goal-fixtures";

describe("goals of a topic", () => {
  it("name every goal with the numbers of the modules that take the topic in", () => {
    const other = goal({
      slug: "other",
      title: "Other",
      lang: "ru",
      modules: [
        module({
          id: "one",
          order: 3,
          phase: "x",
          topics: [{ path: "arch/flow", captured: true, title: "Flow" }],
        }),
      ],
    });
    expect(topicGoals([PREP, other], "arch/flow")).toEqual([
      { slug: "prep", title: "Prep", lang: "en", modules: [1, 3] },
      { slug: "other", title: "Other", lang: "ru", modules: [3] },
    ]);
  });

  it("leave out a topic outside every goal and the archived goals, but keep a finished one", () => {
    expect(topicGoals([PREP], "arch/none")).toEqual([]);
    expect(topicGoals([{ ...PREP, status: "archived" }], "arch/flow")).toEqual(
      [],
    );
    expect(
      topicGoals([{ ...PREP, status: "done" }], "arch/flow").map(
        (entry) => entry.slug,
      ),
    ).toEqual(["prep"]);
  });
});
