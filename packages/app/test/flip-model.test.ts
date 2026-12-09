import type { CardEntry, CardStatus, TopicMeta } from "@wastech-learn/core";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  flipCards,
  keepOrder,
  scopeFlipCards,
  shuffle,
  step,
} from "../src/app/screens/flip/flip-model";

const card = (id: string, status: CardStatus = "active"): CardEntry => ({
  id,
  topic: "arch/flow",
  domain: "arch",
  type: "basic",
  status,
  bloom: "remember",
  grading: "self",
  idea: null,
  tags: [],
  created: "2026-11-01",
  lang: "en",
  langPair: null,
  title: id,
  variants: ["main", "rev"],
  file: `content/arch/flow/cards/${id}.md`,
  questionHtml: "",
  reverseHtml: null,
  answerHtml: "",
  rubric: [],
  explanationHtml: "",
  sourcesHtml: "",
  contentHash: "sha256:x",
});

const topic = (cards: string[]): TopicMeta => ({
  path: "arch/flow",
  domain: "arch",
  title: "Flow",
  lang: "en",
  status: "active",
  familiarity: "new",
  created: "2026-11-01",
  tags: [],
  related: [],
  keyIdeaHtml: "",
  summary: [],
  materialsHtml: "",
  cards,
});

describe("flip model", () => {
  it("lines up a scope's topics in the order of the modules, without planned or archived topics, each card once", () => {
    const at = (
      path: string,
      cards: string[],
      status: TopicMeta["status"] = "active",
    ): TopicMeta => ({ ...topic(cards), path, status });
    const topics = [
      at("arch/flow", ["c1", "c2"]),
      at("net/async", ["c3", "c4"]),
      at("old/gone", ["c5"], "archived"),
      // A card listed by two topics is shown with the first.
      at("net/again", ["c3", "c6"]),
    ];
    const cards = ["c1", "c2", "c3", "c4", "c5", "c6"].map((id) =>
      card(id, id === "c4" ? "draft" : "active"),
    );
    expect(
      scopeFlipCards(
        ["net/async", "arch/flow", "planned/topic", "old/gone", "net/again"],
        topics,
        cards,
      ).map((entry) => entry.id),
    ).toEqual(["c3", "c1", "c2", "c6"]);
    expect(scopeFlipCards([], topics, cards)).toEqual([]);
  });

  it("keeps the topic's active cards in its order, once per card", () => {
    const cards = [
      card("c3"),
      card("c1"),
      card("c2", "draft"),
      card("c4", "retired"),
      card("x9"),
    ];
    expect(
      flipCards(topic(["c1", "c2", "c3", "c4", "gone"]), cards).map(
        (entry) => entry.id,
      ),
    ).toEqual(["c1", "c3"]);
  });

  it("shuffles into a permutation of the same cards", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer(), { maxLength: 40 }),
        // A random source returns a number in [0, 1); NaN is outside that contract, not a case to shuffle.
        fc.array(
          fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
          { minLength: 1 },
        ),
        (list, draws) => {
          let at = 0;
          const random = (): number => draws[at++ % draws.length] ?? 0;
          const result = shuffle(list, random);
          expect([...result].sort()).toEqual([...list].sort());
        },
      ),
      // A fixed seed keeps the suite deterministic; widen the search locally by changing it.
      { seed: 20_261_209 },
    );
  });

  it("gives the same order for the same random source", () => {
    const list = ["a", "b", "c", "d", "e"];
    expect(shuffle(list, () => 0)).toEqual(["b", "c", "d", "e", "a"]);
    expect(shuffle(list, () => 0.999)).toEqual(list);
  });

  it("keeps the order on screen through a content reload", () => {
    const shown = [card("b"), card("a"), card("c")];
    const fresh = [card("a"), card("c"), card("d")];
    expect(keepOrder(shown, fresh).map((entry) => entry.id)).toEqual([
      "a",
      "c",
      "d",
    ]);
    expect(keepOrder(shown, fresh)[0]).toBe(fresh[0]);
  });

  it("moves within the cards and the end of the look-through", () => {
    expect(step(0, 3, -1)).toBe(0);
    expect(step(1, 3, 1)).toBe(2);
    expect(step(2, 3, 1)).toBe(3);
    expect(step(3, 3, 1)).toBe(3);
    expect(step(3, 3, -1)).toBe(2);
  });
});
