import { describe, expect, it } from "vitest";
import {
  buildSearchIndex,
  compileBundle,
  parseContent,
  promptMarkdown,
  revealFor,
  type Card,
} from "../src/index.js";
import { repoWith, topicFiles, type CardSpec } from "./content-builders.js";

const SOURCES = "## Sources\n\n- [Summary: TL;DR](../summary.md#tldr)";
const second = (sections: Readonly<Record<string, string>>): string =>
  [
    SOURCES,
    ...Object.entries(sections).map(
      ([name, markdown]) => `## ${name}\n\n${markdown}`,
    ),
  ].join("\n\n");

const RU = {
  "Question@ru": "[Ctx] Что это?",
  "Answer@ru": "Короткий ответ.",
};

const cardOf = async (
  spec: CardSpec,
  topicLang?: string,
  domain?: string,
): Promise<Card> => {
  const files = repoWith([{ id: "7k2m9xqd", ...spec }]);
  if (topicLang !== undefined)
    for (const [path, text] of topicFiles("arch", "flow", topicLang))
      files.set(path, text);
  if (domain !== undefined) {
    const moved = new Map(topicFiles(domain, "flow", topicLang));
    for (const [path, text] of files)
      if (path.includes("/cards/"))
        moved.set(path.replace("/arch/", `/${domain}/`), text);
    const { model } = await parseContent(moved);
    return model.cards[0]!;
  }
  const { model } = await parseContent(files);
  return model.cards[0]!;
};

describe("a card with a second text", () => {
  it("is one card with the review items and the hash it had without it", async () => {
    for (const type of ["why", "reversed"]) {
      const plain = await cardOf({ type });
      const bilingual = await cardOf({ type, rest: second(RU) });
      expect(bilingual.items).toEqual(plain.items);
      expect(bilingual.contentHash).toBe(plain.contentHash);
      expect(plain.translation).toBeUndefined();
      expect(bilingual.translation).toMatchObject({
        lang: "ru",
        question: { markdown: RU["Question@ru"] },
        answer: { markdown: RU["Answer@ru"] },
      });
    }
  });

  it("hashes the second text the way a card written in that language is hashed", async () => {
    const translated = await cardOf({ rest: second(RU) });
    const russian = await cardOf({
      question: RU["Question@ru"],
      answer: RU["Answer@ru"],
    });
    expect(translated.translation?.contentHash).toBe(russian.contentHash);
    expect(translated.translation?.contentHash).not.toBe(
      translated.contentHash,
    );
  });

  it.each<[string, Readonly<Record<string, string>>]>([
    ["no answer", { "Question@ru": "Что?" }],
    ["an empty answer", { "Question@ru": "Что?", "Answer@ru": "" }],
    [
      "a rubric the primary text lacks",
      { ...RU, "Rubric@ru": "- (!) Назвать главное" },
    ],
    ["another language", { "Question@pl": "Co?", "Answer@pl": "To." }],
    ["its own language", { "Question@en": "What?", "Answer@en": "This." }],
  ])("has no translation with %s", async (_name, sections) => {
    expect((await cardOf({ rest: second(sections) })).translation).toBe(
      undefined,
    );
  });

  it("has no translation when the primary explanation is not translated", async () => {
    const rest = `## Explanation\n\nBecause.\n\n${second(RU)}`;
    expect((await cardOf({ rest })).translation).toBeUndefined();
    const full = `## Explanation\n\nBecause.\n\n${second({ ...RU, "Explanation@ru": "Потому." })}`;
    expect((await cardOf({ rest: full })).translation).toMatchObject({
      explanation: { markdown: "Потому." },
    });
  });

  it("has no translation when its cloze gaps differ, so a prompt never shows the answer", async () => {
    const card = await cardOf({
      type: "cloze",
      question: "The {{c1::window}} limits it.",
      rest: second({
        "Question@ru": "Его ограничивает окно.",
        "Answer@ru": "Ответ.",
      }),
    });
    expect(card.translation).toBeUndefined();
    expect(promptMarkdown(card, "c1", "ru")).toBe("The […] limits it.");
  });

  it("counts the second language from the card's own lang", async () => {
    const card = await cardOf({
      extraFrontMatter: "lang: ru",
      rest: second({ "Question@en": "What?", "Answer@en": "This." }),
    });
    expect(card.translation?.lang).toBe("en");
    const polish = await cardOf({
      extraFrontMatter: "lang: pl",
      rest: second(RU),
    });
    expect(polish.translation).toBeUndefined();
  });

  it("is not read in a language domain", async () => {
    const card = await cardOf({ rest: second(RU) }, "en", "lang-en");
    expect(card.translation).toBeUndefined();
  });
});

describe("prompt and reveal in a language", () => {
  it("hides the asked gap in both texts by its number", async () => {
    const card = await cardOf({
      type: "cloze",
      question: "The {{c1::window}} and the {{c2::buffer}}.",
      rest: second({
        "Question@ru": "{{c2::Буфер}} и {{c1::окно::что}}.",
        "Answer@ru": "Ответ.",
      }),
    });
    expect(promptMarkdown(card, "c1")).toBe("The […] and the buffer.");
    expect(promptMarkdown(card, "c1", "ru")).toBe("Буфер и [что].");
    expect(revealFor(card, "c1", "ru")).toMatchObject({
      answer: "Ответ.",
      cloze: ["окно"],
    });
  });

  it("asks the reverse side with the answer of the same language", async () => {
    const card = await cardOf({ type: "reversed", rest: second(RU) });
    expect(promptMarkdown(card, "rev", "ru")).toBe("Короткий ответ.");
    expect(revealFor(card, "rev", "ru").answer).toBe("[Ctx] Что это?");
  });

  it("falls back to the primary text in a language the card lacks", async () => {
    const card = await cardOf({});
    expect(promptMarkdown(card, "main", "ru")).toBe("[Ctx] What is it?");
  });
});

const SUMMARY_RU =
  "---\nstatus: active\nupdated: 2026-12-25\n---\n\n# Поток\n\n## TL;DR\n\nПро дросселирование.\n\n## Trade-offs\n";

const withKeyIdea = (files: Map<string, string>): Map<string, string> => {
  const path = "content/arch/flow/index.md";
  return files.set(
    path,
    `${files.get(path) ?? ""}\n## Key idea@ru\n\nМысль.\n`,
  );
};

const bundleOf = async (files: Map<string, string>) => {
  const { model, findings } = await parseContent(files);
  expect(findings).toEqual([]);
  return compileBundle(model, files, {
    builtAt: new Date("2026-12-25T00:00:00Z"),
  });
};

describe("the bundle", () => {
  it("holds only the parts of a topic that are translated", async () => {
    const plain = await bundleOf(repoWith([]));
    expect(plain.topics[0]).not.toHaveProperty("translation");

    const idea = await bundleOf(withKeyIdea(repoWith([])));
    expect(idea.topics[0]?.translation).toEqual({
      lang: "ru",
      keyIdeaHtml: "<p>Мысль.</p>",
    });

    const summary = await bundleOf(
      repoWith([], [["content/arch/flow/summary.ru.md", SUMMARY_RU]]),
    );
    expect(summary.topics[0]?.translation).toEqual({
      lang: "ru",
      title: "Поток",
      summary: [{ name: "TL;DR", html: "<p>Про дросселирование.</p>" }],
    });
  });

  it("renders the second text through the same sanitizer", async () => {
    const bundle = await bundleOf(
      repoWith([
        {
          rest: second({
            ...RU,
            "Answer@ru": 'Ответ<script>alert("x")</script>.',
          }),
        },
      ]),
    );
    const translation = bundle.cards[0]?.translation;
    expect(translation).toMatchObject({ lang: "ru", reverseHtml: null });
    expect(translation?.answerHtml).not.toContain("<script");
  });

  it("reports a broken second summary like any other file of the topic", async () => {
    const { findings } = await parseContent(
      repoWith(
        [],
        [
          [
            "content/arch/flow/summary.ru.md",
            "---\nstatus: bogus\nupdated: 2026-12-25\n---\n\n# Поток\n",
          ],
        ],
      ),
    );
    expect(findings).toMatchObject([
      {
        ruleId: "front-matter-schema",
        file: "content/arch/flow/summary.ru.md",
        line: 2,
      },
    ]);
  });
});

describe("search", () => {
  it("finds a card and a topic by a word of the second text, once each", async () => {
    const files = withKeyIdea(
      repoWith(
        [{ id: "7k2m9xqd", rest: second(RU) }],
        [["content/arch/flow/summary.ru.md", SUMMARY_RU]],
      ),
    );
    const { model } = await parseContent(files);
    const index = buildSearchIndex(model);
    expect(index.search("короткий")).toMatchObject([
      { kind: "card", id: "7k2m9xqd", snippet: "[Ctx] What is it?" },
    ]);
    expect(index.search("дросселирование")).toMatchObject([
      { kind: "topic", id: "arch/flow", title: "Flow", snippet: "Idea." },
    ]);
    expect(index.search("поток", { kinds: ["topic"] })).toHaveLength(1);
  });
});
