import type { CardEntry, TopicMeta } from "@wastech-learn/core";
import { describe, expect, it } from "vitest";
import {
  keyIdeaIn,
  otherText,
  switched,
  textIn,
  topicIn,
} from "../src/app/lang/texts";
import { BUNDLE } from "./snapshot";

const TOPIC: TopicMeta = {
  ...BUNDLE.topics[0]!,
  lang: "en",
  title: "Flow",
  keyIdeaHtml: "<p>Idea</p>",
  summary: [
    { name: "TL;DR", html: "<p>Short</p>" },
    { name: "Trade-offs", html: "<p>Costs</p>" },
    { name: "Open questions", html: "<p>Mine</p>" },
  ],
};
const CARD: CardEntry = {
  ...BUNDLE.cards[0]!,
  lang: "en",
  translation: {
    lang: "ru",
    questionHtml: "вопрос",
    reverseHtml: null,
    answerHtml: "ответ",
    rubric: [],
    explanationHtml: "",
    contentHash: "sha256:ru",
  },
};

describe("a card's texts", () => {
  it("are taken by language, the primary one when there is no such text", () => {
    expect(textIn(CARD, "ru").answerHtml).toBe("ответ");
    expect(textIn(CARD, "en")).toBe(CARD);
    expect(textIn(BUNDLE.cards[0]!, "ru").lang).toBe("en");
    expect(otherText(CARD, "en")?.lang).toBe("ru");
    expect(otherText(CARD, "ru")?.lang).toBe("en");
    expect(otherText(BUNDLE.cards[0]!, "en")).toBeUndefined();
  });

  it("switch between the two languages of the pair", () => {
    expect(switched("ru")).toBe("en");
    expect(switched("en")).toBe("ru");
  });
});

describe("a topic read in its second language", () => {
  it("falls back part by part and says which language each part is in", () => {
    const partial: TopicMeta = {
      ...TOPIC,
      translation: {
        lang: "ru",
        title: "Поток",
        summary: [{ name: "TL;DR", html: "<p>Коротко</p>" }],
      },
    };
    expect(topicIn(partial, "ru")).toEqual({
      title: { lang: "ru", text: "Поток" },
      keyIdea: { lang: "en", html: "<p>Idea</p>" },
      sections: [
        { name: "TL;DR", lang: "ru", html: "<p>Коротко</p>" },
        { name: "Trade-offs", lang: "en", html: "<p>Costs</p>" },
        { name: "Open questions", lang: "en", html: "<p>Mine</p>" },
      ],
    });
    expect(topicIn(partial, "en").title).toEqual({ lang: "en", text: "Flow" });
  });

  it("keeps the open questions in the topic's own language even if the file has them", () => {
    const { sections } = topicIn(
      {
        ...TOPIC,
        translation: {
          lang: "ru",
          title: "Поток",
          summary: [{ name: "Open questions", html: "<p>Копия</p>" }],
        },
      },
      "ru",
    );
    expect(sections.at(-1)).toEqual({
      name: "Open questions",
      lang: "en",
      html: "<p>Mine</p>",
    });
  });

  it("shows a translated key idea on its own", () => {
    const topic: TopicMeta = {
      ...TOPIC,
      translation: { lang: "ru", keyIdeaHtml: "<p>Мысль</p>" },
    };
    expect(keyIdeaIn(topic, "ru")).toEqual({
      lang: "ru",
      html: "<p>Мысль</p>",
    });
    expect(topicIn(topic, "ru").title.lang).toBe("en");
  });
});
