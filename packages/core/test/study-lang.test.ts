import { describe, expect, it } from "vitest";
import { secondLang, shownLang, type ContentLang } from "../src/index.js";

describe("secondLang", () => {
  it.each<[ContentLang, string, string | undefined]>([
    ["ru", "dotnet", "en"],
    ["en", "architecture", "ru"],
    ["pl", "architecture", undefined],
    ["pl", "lang-pl", undefined],
    ["ru", "lang-pl", undefined],
    ["en", "lang-de", undefined],
  ])("of a %s text in %s is %s", (lang, domain, second) => {
    expect(secondLang(lang, domain)).toBe(second);
  });
});

describe("shownLang", () => {
  const LANGS = [undefined, "ru", "en"] as const;
  // The rule written out by hand for every combination, so the test does not repeat the implementation.
  const expected = (
    texts: readonly ContentLang[],
    onCard: ContentLang | undefined,
    goal: ContentLang | undefined,
    remembered: ContentLang | undefined,
  ): ContentLang => {
    if (onCard !== undefined && texts.includes(onCard)) return onCard;
    if (goal !== undefined && texts.includes(goal)) return goal;
    if (remembered !== undefined && texts.includes(remembered))
      return remembered;
    return texts[0]!;
  };

  it("takes the card's choice, then the goal's, then the remembered one, then the card's own language", () => {
    const pairs: readonly [ContentLang, ContentLang | undefined][] = [
      ["ru", "en"],
      ["en", "ru"],
      ["ru", undefined],
      ["en", undefined],
      ["pl", undefined],
    ];
    for (const [primary, second] of pairs)
      for (const onCard of LANGS)
        for (const goal of LANGS)
          for (const remembered of LANGS) {
            const texts = second === undefined ? [primary] : [primary, second];
            expect(
              shownLang(primary, second, { onCard, goal, remembered }),
              JSON.stringify({ texts, onCard, goal, remembered }),
            ).toBe(expected(texts, onCard, goal, remembered));
          }
  });

  it.each<[string, Parameters<typeof shownLang>, ContentLang]>([
    ["nothing chosen", ["en", "ru", {}], "en"],
    ["remembered", ["en", "ru", { remembered: "ru" }], "ru"],
    [
      "goal over remembered",
      ["ru", "en", { goal: "en", remembered: "ru" }],
      "en",
    ],
    ["card over goal", ["ru", "en", { onCard: "ru", goal: "en" }], "ru"],
    ["no second text", ["ru", undefined, { goal: "en" }], "ru"],
    ["Polish card", ["pl", undefined, { goal: "en", remembered: "ru" }], "pl"],
  ])("%s", (_name, args, lang) => {
    expect(shownLang(...args)).toBe(lang);
  });
});
