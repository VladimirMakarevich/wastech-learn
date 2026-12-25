import { describe, expect, it } from "vitest";
import { checkContent, type Finding } from "../src/index.js";
import { repoWith, topicFiles, type CardSpec } from "./content-builders.js";

const CARD = "content/arch/flow/cards/7k2m9xqd.md";
const SOURCES = "## Sources\n\n- [Summary: TL;DR](../summary.md#tldr)";
const RUBRIC = "- (!) First\n- Second";

const rest = (
  sections: Readonly<Record<string, string>>,
  primary = "",
): string =>
  [
    ...(primary === "" ? [] : [primary]),
    SOURCES,
    ...Object.entries(sections).map(
      ([name, markdown]) => `## ${name}\n\n${markdown}`,
    ),
  ].join("\n\n");

const RU = { "Question@ru": "[Ctx] Что это?", "Answer@ru": "Ответ." };

interface Located {
  readonly ruleId: string;
  readonly params: Finding["params"];
  /** Text of the line the finding points at. */
  readonly at: string | undefined;
}

const located = async (
  files: Map<string, string>,
  file = CARD,
): Promise<readonly Located[]> => {
  const { findings } = await checkContent({ files });
  return findings.map((finding) => {
    expect(finding).toMatchObject({ severity: "error", file });
    return {
      ruleId: finding.ruleId,
      params: finding.params,
      at: files.get(file)?.split("\n")[(finding.line ?? 0) - 1],
    };
  });
};

const forCard = (spec: CardSpec) =>
  located(repoWith([{ id: "7k2m9xqd", ...spec }]));

describe("check: the second text of a card", () => {
  it("passes a complete pair", async () => {
    expect(await forCard({ rest: rest(RU) })).toEqual([]);
    expect(
      await forCard({
        type: "scenario",
        rest: rest(
          { ...RU, "Rubric@ru": "- (!) Первый\n- Второй" },
          `## Rubric\n\n${RUBRIC}`,
        ),
      }),
    ).toEqual([]);
  });

  it.each(["Question@en", "Question@pl", "Answer@de"])(
    "flags ## %s, which is not the second language of an English card",
    async (name) => {
      expect(await forCard({ rest: rest({ [name]: "Text." }) })).toEqual([
        {
          ruleId: "translation-lang",
          params: { lang: name.split("@")[1] },
          at: `## ${name}`,
        },
      ]);
    },
  );

  it("flags any second text in a language domain", async () => {
    const files = new Map(topicFiles("lang-en", "flow"));
    const file = "content/lang-en/flow/cards/7k2m9xqd.md";
    files.set(
      file,
      repoWith([{ id: "7k2m9xqd", rest: rest(RU) }]).get(CARD) ?? "",
    );
    expect(
      (await located(files, file)).map((finding) => finding.ruleId),
    ).toEqual(["translation-lang", "translation-lang"]);
  });

  it.each(["Sources@ru", "Qestion@ru", "Notes@pl"])(
    "flags ## %s, which the format does not have",
    async (name) => {
      expect(await forCard({ rest: rest({ ...RU, [name]: "Text." }) })).toEqual(
        [
          {
            ruleId: "translation-section",
            params: { section: name },
            at: `## ${name}`,
          },
        ],
      );
    },
  );

  it("flags a question without an answer and the other way round", async () => {
    expect(
      await forCard({ rest: rest({ "Question@ru": "Что?" }) }),
    ).toMatchObject([
      {
        ruleId: "translation-incomplete",
        params: { section: "Answer@ru" },
        at: "## Question@ru",
      },
    ]);
    expect(
      await forCard({ rest: rest({ "Answer@ru": "Это." }) }),
    ).toMatchObject([
      {
        ruleId: "translation-incomplete",
        params: { section: "Question@ru" },
        at: "## Answer@ru",
      },
    ]);
  });

  it("flags an explanation or a rubric only one text has", async () => {
    expect(
      await forCard({ rest: rest(RU, "## Explanation\n\nBecause.") }),
    ).toMatchObject([
      {
        ruleId: "translation-incomplete",
        params: { section: "Explanation@ru" },
        at: "## Question@ru",
      },
    ]);
    expect(
      await forCard({ rest: rest({ ...RU, "Explanation@ru": "Потому." }) }),
    ).toMatchObject([
      {
        ruleId: "translation-incomplete",
        params: { section: "Explanation" },
        at: "## Explanation@ru",
      },
    ]);
  });

  it("flags cloze gaps with other numbers", async () => {
    for (const question of ["Окно.", "{{c2::Окно}}.", "{{c1::Окно}} {{c2::и}}"])
      expect(
        await forCard({
          type: "cloze",
          question: "The {{c1::window}}.",
          rest: rest({ ...RU, "Question@ru": question }),
        }),
      ).toEqual([
        {
          ruleId: "translation-cloze",
          params: { expected: "c1" },
          at: "## Question@ru",
        },
      ]);
  });

  it("flags a rubric with another number of items or another required one", async () => {
    for (const rubric of ["- (!) Первый", "- Первый\n- (!) Второй"])
      expect(
        await forCard({
          type: "scenario",
          rest: rest({ ...RU, "Rubric@ru": rubric }, `## Rubric\n\n${RUBRIC}`),
        }),
      ).toEqual([
        { ruleId: "translation-rubric", params: {}, at: "## Rubric@ru" },
      ]);
  });

  it("holds the second text to the same limits", async () => {
    const words = Array.from({ length: 26 }, () => "слово").join(" ");
    expect(
      await forCard({ rest: rest({ ...RU, "Answer@ru": words }) }),
    ).toMatchObject([{ ruleId: "answer-words", at: "## Answer@ru" }]);
    expect(
      await forCard({ rest: rest({ ...RU, "Question@ru": words }) }),
    ).toMatchObject([{ ruleId: "question-words", at: "## Question@ru" }]);
    expect(
      await forCard({
        type: "why",
        rest: rest({ ...RU, "Answer@ru": "- а\n- б\n- в\n- г" }),
      }),
    ).toMatchObject([{ ruleId: "answer-points", at: "## Answer@ru" }]);
    expect(
      await forCard({
        type: "cloze",
        question: "The {{c1::window}}.",
        rest: rest({ ...RU, "Question@ru": "{{c1::Окно}} и {{c1::буфер}}" }),
      }),
    ).toMatchObject([{ ruleId: "cloze-gaps", at: "## Question@ru" }]);
  });
});

describe("check: the second text of a topic", () => {
  const summary = (section: string): string =>
    `---\nstatus: active\nupdated: 2026-12-25\n---\n\n# Поток\n\n## TL;DR\n\nКоротко.\n\n## ${section}\n\nТекст.\n`;

  it("flags a summary in a language the topic has no pair in", async () => {
    for (const lang of ["en", "pl"]) {
      const file = `content/arch/flow/summary.${lang}.md`;
      expect(
        await located(repoWith([], [[file, summary("Sources")]]), file),
      ).toMatchObject([{ ruleId: "translation-lang", params: { lang } }]);
    }
  });

  it("flags open questions and suffixed sections in the second summary", async () => {
    const file = "content/arch/flow/summary.ru.md";
    for (const section of ["Open questions", "Sources@ru"])
      expect(
        await located(repoWith([], [[file, summary(section)]]), file),
      ).toEqual([
        {
          ruleId: "translation-section",
          params: { section },
          at: `## ${section}`,
        },
      ]);
  });

  it("leaves an ordinary heading with an @ alone", async () => {
    const file = "content/arch/flow/summary.md";
    for (const heading of ["@Input", "Migrating from @Input"]) {
      const files = repoWith([]);
      files.set(file, `${files.get(file) ?? ""}\n## ${heading}\n\nText.\n`);
      expect(await located(files, file)).toEqual([]);
    }
  });

  it("flags every suffix in index.md except the key idea's second language", async () => {
    const file = "content/arch/flow/index.md";
    const withSection = (name: string): Map<string, string> => {
      const files = repoWith([]);
      return files.set(
        file,
        `${files.get(file) ?? ""}\n## ${name}\n\nТекст.\n`,
      );
    };
    expect(await located(withSection("Key idea@ru"), file)).toEqual([]);
    expect(await located(withSection("Key idea@pl"), file)).toMatchObject([
      { ruleId: "translation-lang" },
    ]);
    expect(await located(withSection("Pretest@ru"), file)).toMatchObject([
      { ruleId: "translation-section" },
    ]);
  });
});
