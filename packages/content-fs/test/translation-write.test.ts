import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  TOOL_INPUT_SCHEMAS,
  sha256Hex,
  type LearnError,
  type SaveTranslationInput,
} from "@wastech-learn/core";
import { seededRng } from "@wastech-learn/srs";
import { describe, expect, it } from "vitest";
import {
  addCards,
  openWorkspace,
  readSource,
  saveGoal,
  saveSource,
  saveTranslation,
  updateCard,
  type Workspace,
} from "../src/index.js";
import { bilingualCopy, goldenCopy } from "./helpers.js";

const TOPIC = "dotnet/async-await";
const DIR = `content/${TOPIC}`;
const STREAMS = "content/architecture/backpressure";
/** A `why` card with an explanation, translated in the fixture. */
const WHY = `${STREAMS}/cards/0d1gjcys.md`;

const workspaceOn = (root: string): Workspace =>
  openWorkspace({
    root,
    now: () => new Date("2026-12-25T10:00:00.000Z"),
    random: seededRng(7),
  });

const read = (root: string, path: string): Promise<string> =>
  readFile(join(root, path), "utf8");

/** Every content file as path → text, to prove what a call left alone. */
const readAll = async (root: string): Promise<Map<string, string>> => {
  const files = await readdir(join(root, "content"), {
    recursive: true,
    withFileTypes: true,
  });
  const texts = new Map<string, string>();
  for (const file of files)
    if (file.isFile()) {
      const path = join(file.parentPath, file.name);
      texts.set(path.slice(root.length + 1), await readFile(path, "utf8"));
    }
  return texts;
};

const changed = async (
  root: string,
  before: ReadonlyMap<string, string>,
): Promise<string[]> =>
  [...(await readAll(root))]
    .filter(([path, text]) => before.get(path) !== text)
    .map(([path]) => path)
    .sort();

const refusal = async (call: Promise<unknown>): Promise<LearnError> => {
  try {
    await call;
  } catch (error) {
    return error as LearnError;
  }
  throw new Error("expected the call to be refused");
};

const CARD_EN = {
  id: "8cjwncpr",
  question:
    "[.NET async] What should a hot method return if it usually completes synchronously?",
  answer: "`ValueTask<T>`: no Task allocation on the synchronous path.",
};

const INPUT: SaveTranslationInput = {
  topic: TOPIC,
  lang: "en",
  title: "Async/await in .NET",
  keyIdea: "`await` does not block the thread.",
  sections: { "TL;DR": "A way to not hold a thread while waiting." },
  cards: [CARD_EN],
};

describe("saveTranslation", () => {
  it("writes the title, the key idea, sections and cards at once and leaves every primary text as it was", async () => {
    const root = await goldenCopy();
    const before = await readAll(root);
    const outcome = await saveTranslation(workspaceOn(root), INPUT);
    expect(outcome.report.errorCount).toBe(0);
    expect(outcome).toMatchObject({
      status: "written",
      result: { topic: TOPIC, cards: [CARD_EN.id] },
    });
    const card = `${DIR}/cards/${CARD_EN.id}.md`;
    expect(await changed(root, before)).toEqual([
      card,
      `${DIR}/index.md`,
      `${DIR}/summary.en.md`,
    ]);
    expect(await read(root, card)).toBe(
      `${before.get(card)!}\n## Question@en\n\n${CARD_EN.question}\n\n## Answer@en\n\n${CARD_EN.answer}\n`,
    );
    const index = await read(root, `${DIR}/index.md`);
    expect(
      index.replace(
        "## Key idea@en\n\n`await` does not block the thread.\n\n",
        "",
      ),
    ).toBe(before.get(`${DIR}/index.md`));
    expect(index.indexOf("## Key idea@en")).toBeLessThan(
      index.indexOf("## Pretest"),
    );
    const summary = await read(root, `${DIR}/summary.en.md`);
    expect(summary).toContain("status: active\nupdated: 2026-12-25\n");
    expect(summary).toContain(
      "# Async/await in .NET\n\n## TL;DR\n\nA way to not hold a thread while waiting.\n\n## Mental model\n",
    );
    expect(summary).not.toContain("## Open questions");
  });

  it("adds to a second summary already there and keeps the sections it does not name", async () => {
    const root = await bilingualCopy();
    const path = `${STREAMS}/summary.ru.md`;
    const before = await read(root, path);
    const outcome = await saveTranslation(workspaceOn(root), {
      topic: "architecture/backpressure",
      lang: "ru",
      sections: { "Trade-offs": "Коротко о цене." },
    });
    expect(outcome.status).toBe("written");
    const after = await read(root, path);
    expect(after).toContain("## Trade-offs\n\nКоротко о цене.\n\n## When not");
    const without = (text: string): string =>
      text
        .replace(/## Trade-offs\n[\s\S]*?(?=\n## )/, "")
        .replace(/updated: .*/, "");
    expect(without(after)).toBe(without(before));
  });

  it("replaces a whole second text of a card instead of mixing it with the old one", async () => {
    const root = await bilingualCopy();
    await saveTranslation(workspaceOn(root), {
      topic: "architecture/backpressure",
      lang: "ru",
      cards: [
        {
          id: "0d1gjcys",
          question: "[Streaming] Зачем нужен demand?",
          answer: "Чтобы не переполнить буфер.",
          explanation: "См. схему.",
        },
      ],
    });
    const text = await read(root, WHY);
    expect(text).toContain("## Explanation@ru\n\nСм. схему.\n");
    expect(text).not.toContain("Поток demand");
  });

  it("refuses the topic's own language, a topic without a pair and a card of another topic", async () => {
    const root = await goldenCopy();
    const before = await readAll(root);
    const workspace = workspaceOn(root);
    for (const [topic, lang] of [
      [TOPIC, "ru"],
      ["lang-pl/w-restauracji", "ru"],
    ] as const)
      expect(
        await refusal(
          saveTranslation(workspace, { topic, lang, keyIdea: "Idea." }),
        ),
      ).toMatchObject({ code: "input-invalid", field: "lang" });
    expect(
      await refusal(
        saveTranslation(workspace, {
          ...INPUT,
          cards: [CARD_EN, { ...CARD_EN, id: "0d1gjcys" }],
        }),
      ),
    ).toMatchObject({ code: "card-not-found", subject: "0d1gjcys" });
    expect(await changed(root, before)).toEqual([]);
  });

  it("needs the title for a new summary and every part the primary card has", async () => {
    const workspace = workspaceOn(await goldenCopy());
    expect(
      await refusal(
        saveTranslation(workspace, {
          topic: TOPIC,
          lang: "en",
          sections: { "TL;DR": "Short." },
        }),
      ),
    ).toMatchObject({ code: "input-invalid", field: "title" });
    // 73y2xbmz has a rubric and an explanation.
    const card = { id: "73y2xbmz", question: "Why?", answer: "Because." };
    const attempt = (extra: object) =>
      refusal(
        saveTranslation(workspace, {
          topic: TOPIC,
          lang: "en",
          cards: [{ ...card, ...extra }],
        }),
      );
    expect(await attempt({})).toMatchObject({
      code: "input-invalid",
      field: "cards[0].rubric",
    });
    expect(await attempt({ rubric: ["(!) One"] })).toMatchObject({
      field: "cards[0].explanation",
    });
  });

  it("writes nothing when one of the texts breaks a rule", async () => {
    const root = await goldenCopy();
    const before = await readAll(root);
    const outcome = await saveTranslation(workspaceOn(root), {
      ...INPUT,
      cards: [{ ...CARD_EN, answer: "word ".repeat(20).trim() }],
    });
    expect(outcome.status).toBe("blocked");
    expect(outcome.report.findings).toMatchObject([
      { ruleId: "answer-words", severity: "error" },
    ]);
    expect(await changed(root, before)).toEqual([]);
  });

  it("does not rebuild a second summary it cannot read", async () => {
    const root = await goldenCopy();
    await writeFile(join(root, `${DIR}/summary.en.md`), "my own notes\n");
    const outcome = await saveTranslation(workspaceOn(root), INPUT);
    expect(outcome.status).toBe("blocked");
    expect(await read(root, `${DIR}/summary.en.md`)).toBe("my own notes\n");
  });
});

const NEW_CARD = {
  title: "Demand",
  type: "basic",
  bloom: "remember",
  grading: "self",
  status: "active",
  question: "[Streaming] What does a consumer send upstream?",
  answer: "Demand: how many items it can take.",
  sources: [{ title: "Summary: Diagram", url: "../summary.md#diagram" }],
} as const;

const addInput = (translation: object) =>
  TOOL_INPUT_SCHEMAS.add_cards.parse({
    topic: "architecture/backpressure",
    requestId: "r1",
    cards: [{ ...NEW_CARD, translation }],
  });

const NEW_RU = {
  lang: "ru",
  question: "[Streaming] Что консюмер отправляет наверх?",
  answer: "Demand: сколько элементов он может принять.",
};

describe("addCards with a second text", () => {
  it("writes both texts into one file, the second after the sources", async () => {
    const root = await goldenCopy();
    const outcome = await addCards(workspaceOn(root), addInput(NEW_RU));
    expect(outcome.status).toBe("written");
    const text = await read(root, outcome.result.paths[0]!);
    expect(text).toContain(
      `## Sources\n\n- [Summary: Diagram](../summary.md#diagram)\n\n## Question@ru\n\n${NEW_RU.question}\n\n## Answer@ru\n\n${NEW_RU.answer}\n`,
    );
  });

  it("writes nothing when the second text breaks a rule or is in the topic's own language", async () => {
    const root = await goldenCopy();
    const before = await readAll(root);
    const workspace = workspaceOn(root);
    const long = await addCards(
      workspace,
      addInput({ ...NEW_RU, answer: "слово ".repeat(20).trim() }),
    );
    expect(long.status).toBe("blocked");
    expect(
      await refusal(addCards(workspace, addInput({ ...NEW_RU, lang: "en" }))),
    ).toMatchObject({
      code: "input-invalid",
      field: "cards[0].translation.lang",
    });
    expect(await changed(root, before)).toEqual([]);
  });
});

const update = (fields: object, extra: object = {}) =>
  TOOL_INPUT_SCHEMAS.update_card.parse({
    id: "0d1gjcys",
    requestId: "r1",
    fields,
    ...extra,
  });

describe("updateCard and the second text", () => {
  it("changes only the part it names and keeps the id", async () => {
    const root = await bilingualCopy();
    const before = await read(root, WHY);
    const outcome = await updateCard(
      workspaceOn(root),
      update({ translation: { lang: "ru", answer: "Чтобы буфер не вырос." } }),
    );
    expect(outcome.result).toMatchObject({
      id: "0d1gjcys",
      retired: undefined,
    });
    expect(await read(root, WHY)).toBe(
      before.replace(
        "Чтобы продюсер не отправил больше, чем консюмер успеет буферизовать и обработать.",
        "Чтобы буфер не вырос.",
      ),
    );
  });

  it("takes the second text off and leaves the primary one byte for byte", async () => {
    const root = await bilingualCopy();
    const golden = await read(await goldenCopy(), WHY);
    await updateCard(workspaceOn(root), update({ translation: null }));
    expect(await read(root, WHY)).toBe(golden);
  });

  it("needs a whole text for the first translation of a card", async () => {
    const workspace = workspaceOn(await goldenCopy());
    const attempt = (translation: object) =>
      refusal(updateCard(workspace, update({ translation })));
    expect(await attempt({ lang: "ru", answer: "Ответ." })).toMatchObject({
      code: "input-invalid",
      field: "fields.translation.question",
    });
    expect(
      await attempt({ lang: "ru", question: "Зачем?", answer: "Ответ." }),
    ).toMatchObject({ field: "fields.translation.explanation" });
    expect(await attempt({ lang: "en", answer: "Answer." })).toMatchObject({
      field: "fields.translation.lang",
    });
  });

  it("starts a successor without the old second text, which stays on the retired card", async () => {
    const root = await bilingualCopy();
    const before = await read(root, WHY);
    const outcome = await updateCard(
      workspaceOn(root),
      update(
        { answer: "To bound the memory between them." },
        { meaningChanged: true },
      ),
    );
    expect(outcome.status).toBe("written");
    const { id } = outcome.result;
    expect(await read(root, `${STREAMS}/cards/${id}.md`)).not.toMatch(
      /^## .+@/m,
    );
    expect(await read(root, WHY)).toBe(
      before.replace("status: active", "status: retired"),
    );
  });

  it("gives a successor the whole new second text", async () => {
    const root = await bilingualCopy();
    const fields = {
      answer: "To bound the memory between them.",
      translation: {
        lang: "ru",
        question: "[Streaming] Зачем консюмер сообщает demand?",
        answer: "Чтобы ограничить память между ними.",
      },
    };
    expect(
      await refusal(
        updateCard(workspaceOn(root), update(fields, { meaningChanged: true })),
      ),
    ).toMatchObject({ field: "fields.translation.explanation" });
    const outcome = await updateCard(
      workspaceOn(root),
      update(
        {
          ...fields,
          translation: { ...fields.translation, explanation: "Новая схема." },
        },
        { meaningChanged: true },
      ),
    );
    const text = await read(root, `${STREAMS}/cards/${outcome.result.id}.md`);
    expect(text).toContain("## Explanation@ru\n\nНовая схема.\n");
    expect(text).not.toContain("Поток demand");
  });

  it("rejects half a second text with meaningChanged before reading anything", () => {
    const parsed = TOOL_INPUT_SCHEMAS.update_card.safeParse({
      id: "0d1gjcys",
      requestId: "r1",
      meaningChanged: true,
      fields: { translation: { lang: "ru", answer: "Ответ." } },
    });
    expect(parsed.error?.issues[0]?.path).toEqual([
      "fields",
      "translation",
      "question",
    ]);
  });
});

describe("a changed meaning in the editor", () => {
  const save = async (root: string, change: (text: string) => string) => {
    const workspace = workspaceOn(root);
    const { text, version } = await readSource(workspace, WHY);
    const outcome = await saveSource(workspace, {
      path: WHY,
      version,
      text: change(text),
      meaning: "new",
    });
    if (outcome.status !== "written") throw new Error(JSON.stringify(outcome));
    return {
      before: text,
      card: outcome.card!,
      text: await read(root, `${STREAMS}/cards/${outcome.card!.id}.md`),
    };
  };
  const NEW_ANSWER = (text: string): string =>
    text.replace(
      "So the producer never sends more than the consumer can buffer and process.",
      "Because memory between them has to stay bounded at any speed.",
    );

  it("leaves an untouched second text on the old card and says so", async () => {
    const root = await bilingualCopy();
    const saved = await save(root, NEW_ANSWER);
    expect(saved.card).toMatchObject({
      retired: "0d1gjcys",
      translationDropped: true,
    });
    expect(saved.text).not.toMatch(/^## .+@/m);
    expect(await read(root, WHY)).toBe(
      saved.before.replace("status: active", "status: retired"),
    );
  });

  it("takes a corrected second text along, unchanged sections included", async () => {
    const root = await bilingualCopy();
    const saved = await save(root, (text) =>
      NEW_ANSWER(text).replace(
        "Чтобы продюсер не отправил больше, чем консюмер успеет буферизовать и обработать.",
        "Потому что память между ними должна оставаться ограниченной.",
      ),
    );
    expect(saved.card).not.toHaveProperty("translationDropped");
    expect(saved.text).toContain("## Question@ru\n\n[Streaming] Зачем");
    expect(saved.text).toContain("Потому что память между ними");
  });

  it("says nothing about a second text the card never had", async () => {
    const saved = await save(await goldenCopy(), NEW_ANSWER);
    expect(saved.card).not.toHaveProperty("translationDropped");
  });
});

describe("other writes", () => {
  it("edit a second summary as a file of its own, dated today", async () => {
    const root = await bilingualCopy();
    const path = `${STREAMS}/summary.ru.md`;
    const text = await read(root, path);
    const outcome = await saveSource(workspaceOn(root), {
      path,
      version: await sha256Hex(text),
      text: text.replace("Раковина с узким сливом", "Раковина с узким стоком"),
    });
    expect(outcome.status).toBe("written");
    expect(await read(root, path)).toContain("updated: 2026-12-25");
  });

  it("set and clear the study language of a goal", async () => {
    const root = await bilingualCopy();
    const path = "goals/team-talk/index.md";
    const before = await read(root, path);
    const save = (studyLang: "en" | null) =>
      saveGoal(
        workspaceOn(root),
        TOOL_INPUT_SCHEMAS.save_goal.parse({
          goal: "team-talk",
          requestId: "r1",
          studyLang,
        }),
      );
    expect((await save("en")).status).toBe("written");
    expect(await read(root, path)).toContain("\nstudyLang: en\n");
    expect((await save(null)).status).toBe("written");
    expect(await read(root, path)).toBe(before);
  });
});
