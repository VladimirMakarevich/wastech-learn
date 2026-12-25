import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  bilingualCopy,
  connect,
  goldenCopy,
  snapshotTree,
  withoutRequests,
  type Session,
} from "./helpers.js";

const ASYNC = "content/dotnet/async-await";
const WHY = "0d1gjcys:main";
const LOG = "reviews/desk1/mcp-2026-11.jsonl";

interface QuizItem {
  item: string;
  topic: string;
  lang: string;
  question: string;
}

const items = async (
  session: Session,
  args: Record<string, unknown>,
): Promise<QuizItem[]> =>
  (await session.call("quiz_next", args)).body.items as QuizItem[];

const tree = async (root: string) => withoutRequests(await snapshotTree(root));

const TRANSLATION = {
  topic: "dotnet/async-await",
  lang: "en",
  title: "Async/await in .NET",
  keyIdea: "`await` does not block the thread.",
  sections: { "TL;DR": "A way to not hold a thread while waiting." },
  cards: [
    {
      id: "8cjwncpr",
      question:
        "[.NET async] What should a hot method return if it usually completes synchronously?",
      answer: "`ValueTask<T>`: no Task allocation on the synchronous path.",
    },
  ],
};

describe("save_translation", () => {
  it("writes the second language of a topic once, whatever the retries", async () => {
    const root = await goldenCopy();
    const session = await connect(root);
    const before = await tree(root);
    const dry = await session.call("save_translation", {
      ...TRANSLATION,
      dryRun: true,
    });
    expect(dry.body).toMatchObject({ status: "dry-run", errors: 0 });
    expect(await tree(root)).toEqual(before);

    const input = { ...TRANSLATION, requestId: "t-1" };
    const result = await session.call("save_translation", input);
    expect(result.body).toMatchObject({
      status: "written",
      topic: "dotnet/async-await",
      cards: ["8cjwncpr"],
      paths: [
        `${ASYNC}/cards/8cjwncpr.md`,
        `${ASYNC}/index.md`,
        `${ASYNC}/summary.en.md`,
      ],
      errors: 0,
    });
    const after = await tree(root);
    expect(after[`${ASYNC}/summary.md`]).toBe(before[`${ASYNC}/summary.md`]);
    expect(after[`${ASYNC}/cards/8cjwncpr.md`]).toContain(
      before[`${ASYNC}/cards/8cjwncpr.md`]!.trimEnd(),
    );
    const again = await session.call("save_translation", input);
    expect(again.body).toEqual(result.body);
    expect(await tree(root)).toEqual(after);
  });

  it("names the field when the language or the call does not fit the topic", async () => {
    const root = await goldenCopy();
    const session = await connect(root);
    const before = await tree(root);
    const own = await session.call("save_translation", {
      ...TRANSLATION,
      lang: "ru",
      requestId: "t-1",
    });
    expect(own.isError).toBe(true);
    expect(own.body).toMatchObject({
      code: "INPUT_INVALID",
      field: "lang",
      detail: "The second language of a ru text is en",
    });
    const foreign = await session.call("save_translation", {
      ...TRANSLATION,
      cards: [{ ...TRANSLATION.cards[0], id: "0d1gjcys" }],
      requestId: "t-2",
    });
    expect(foreign.body).toMatchObject({ code: "CARD_NOT_FOUND" });
    const empty = await session.call("save_translation", {
      topic: "dotnet/async-await",
      lang: "en",
      requestId: "t-3",
    });
    expect(empty.body).toMatchObject({ code: "INPUT_INVALID", field: "cards" });
    const questions = await session.call("save_translation", {
      ...TRANSLATION,
      sections: { "Open questions": "Mine." },
      requestId: "t-4",
    });
    expect(questions.body).toMatchObject({ code: "INPUT_INVALID" });
    expect(await tree(root)).toEqual(before);
  });
});

describe("cards with a second text", () => {
  const card = (translation: object) => ({
    topic: "architecture/backpressure",
    requestId: "a-1",
    cards: [
      {
        title: "Demand",
        type: "basic",
        bloom: "remember",
        grading: "self",
        status: "active",
        question: "[Streaming] What does a consumer send upstream?",
        answer: "Demand: how many items it can take.",
        sources: [{ title: "Summary: Diagram", url: "../summary.md#diagram" }],
        translation,
      },
    ],
  });
  const RU = {
    lang: "ru",
    question: "[Streaming] Что консюмер отправляет наверх?",
    answer: "Demand: сколько элементов он может принять.",
  };

  it("add_cards writes one file with both texts, or nothing when either is wrong", async () => {
    const root = await goldenCopy();
    const session = await connect(root);
    const before = await tree(root);
    const wrong = await session.call(
      "add_cards",
      card({ ...RU, answer: "слово ".repeat(20).trim() }),
    );
    expect(wrong.body).toMatchObject({ status: "blocked", errors: 1 });
    expect(await tree(root)).toEqual(before);

    const result = await session.call("add_cards", card(RU));
    expect(result.body).toMatchObject({ status: "written", errors: 0 });
    const [path] = result.body.paths as string[];
    const text = await readFile(join(root, path!), "utf8");
    expect(text).toContain("## Question\n\n[Streaming] What does");
    expect(text).toContain("## Question@ru\n\n[Streaming] Что консюмер");
  });

  it("update_card edits one part, takes the text off, and leaves it behind when the meaning changed", async () => {
    const root = await bilingualCopy();
    const session = await connect(root);
    const file = "content/architecture/backpressure/cards/0d1gjcys.md";
    const read = () => readFile(join(root, file), "utf8");
    const before = await read();
    const update = (requestId: string, fields: object, extra: object = {}) =>
      session.call("update_card", {
        id: "0d1gjcys",
        requestId,
        fields,
        ...extra,
      });

    await update("u-1", {
      translation: { lang: "ru", answer: "Чтобы буфер не вырос." },
    });
    const edited = await read();
    expect(edited.split("## Answer@ru")[0]).toBe(
      before.split("## Answer@ru")[0],
    );
    expect(edited).toContain("## Answer@ru\n\nЧтобы буфер не вырос.\n");

    const half = await update(
      "u-2",
      { translation: { lang: "ru", answer: "Ответ." } },
      { meaningChanged: true },
    );
    expect(half.body).toMatchObject({
      code: "INPUT_INVALID",
      field: "fields.translation.question",
    });

    const next = await update(
      "u-3",
      { answer: "To bound the memory between them." },
      { meaningChanged: true },
    );
    expect(next.body).toMatchObject({ status: "written", retired: "0d1gjcys" });
    const successor = await readFile(
      join(root, (next.body.paths as string[])[1]!),
      "utf8",
    );
    expect(successor).not.toContain("@ru");
    expect(await read()).toContain("## Question@ru");

    const removed = await session.call("update_card", {
      id: "1rd53181",
      requestId: "u-4",
      fields: { translation: null },
    });
    expect(removed.body).toMatchObject({ status: "written" });
    const golden = await goldenCopy();
    const scenario = "content/architecture/backpressure/cards/1rd53181.md";
    expect(await readFile(join(root, scenario), "utf8")).toBe(
      await readFile(join(golden, scenario), "utf8"),
    );
  });
});

describe("the language of a goal", () => {
  it("save_goal sets and clears it and goal_status reports it", async () => {
    const root = await bilingualCopy();
    const session = await connect(root);
    const reported = async () => {
      const { body } = await session.call("goal_status", { goal: "team-talk" });
      return (body.goals as { studyLang: string | null }[])[0]?.studyLang;
    };
    expect(await reported()).toBeNull();
    await session.call("save_goal", {
      goal: "team-talk",
      studyLang: "en",
      requestId: "g-1",
    });
    expect(await reported()).toBe("en");
    await session.call("save_goal", {
      goal: "team-talk",
      studyLang: null,
      requestId: "g-2",
    });
    expect(await reported()).toBeNull();
  });
});

describe("the language of a quiz", () => {
  const PRACTICE = { mode: "practice", limit: 10 };

  it("follows the goal, and gives a card without that text in its own language", async () => {
    const session = await connect(await bilingualCopy());
    const batch = await items(session, {
      ...PRACTICE,
      scope: { goal: "english-interview", topic: "dotnet/async-await" },
    });
    const langs = new Map(batch.map((entry) => [entry.item, entry]));
    expect(langs.get("c0a0v9nh:c1")).toMatchObject({
      lang: "en",
      question:
        "[ASP.NET Core] There is no […] here, so `.Result` does not cause the classic deadlock.",
    });
    expect(langs.get("8cjwncpr:main")?.lang).toBe("ru");
    const plain = await items(session, {
      ...PRACTICE,
      scope: { goal: "team-talk", topic: "dotnet/async-await" },
    });
    expect(new Set(plain.map((entry) => entry.lang))).toEqual(new Set(["ru"]));
  });

  it("takes the language asked for over the goal's", async () => {
    const session = await connect(await bilingualCopy());
    const batch = await items(session, {
      ...PRACTICE,
      lang: "ru",
      scope: { goal: "english-interview", topic: "architecture/backpressure" },
    });
    expect(batch.find((entry) => entry.item === WHY)).toMatchObject({
      lang: "ru",
      question: "[Streaming] Зачем консюмер сообщает продюсеру demand?",
    });
  });

  it("never gives away the answer in either language", async () => {
    const session = await connect(await bilingualCopy());
    for (const lang of ["ru", "en"]) {
      const { body } = await session.call("quiz_next", {
        ...PRACTICE,
        lang,
        scope: { goal: "english-interview" },
      });
      const text = JSON.stringify(body);
      for (const secret of [
        "Чтобы продюсер не отправил",
        "So the producer never sends",
        "Continuations run on the thread pool",
        "Ограничить работу в памяти",
        "SynchronizationContext}}",
        "(!)",
      ])
        expect(text, `${lang}: ${secret}`).not.toContain(secret);
    }
  });

  it("reveals the text asked for, with its own hash", async () => {
    const session = await connect(await bilingualCopy());
    const reveal = async (lang: string) =>
      (await session.call("reveal", { item: WHY, lang })).body;
    const ru = await reveal("ru");
    const en = await reveal("en");
    expect(ru).toMatchObject({
      lang: "ru",
      answer:
        "Чтобы продюсер не отправил больше, чем консюмер успеет буферизовать и обработать.",
    });
    expect(ru.explanation).toContain("Поток demand");
    expect(en).toMatchObject({ lang: "en" });
    expect(ru.contentHash).not.toBe(en.contentHash);
  });

  it("refuses to guess the language of a card with two texts and writes nothing", async () => {
    const root = await bilingualCopy();
    const session = await connect(root);
    const before = await tree(root);
    for (const lang of [undefined, "pl"])
      for (const [tool, args] of [
        ["reveal", { item: WHY }],
        ["record_review", { item: WHY, rating: 3, requestId: "r-1" }],
      ] as const) {
        const { isError, body } = await session.call(tool, {
          ...args,
          ...(lang === undefined ? {} : { lang }),
        });
        expect(isError).toBe(true);
        expect(body).toMatchObject({ code: "INPUT_INVALID", field: "lang" });
      }
    expect(await tree(root)).toEqual(before);
  });

  it("records the language answered in, the card's own when it has one text", async () => {
    const root = await bilingualCopy();
    const session = await connect(root);
    const { contentHash } = (
      await session.call("reveal", { item: WHY, lang: "ru" })
    ).body;
    await session.call("record_review", {
      item: WHY,
      lang: "ru",
      rating: 3,
      requestId: "r-1",
    });
    await session.call("reveal", { item: "8cjwncpr:main" });
    await session.call("record_review", {
      item: "8cjwncpr:main",
      rating: 3,
      requestId: "r-2",
    });
    const events = (await readFile(join(root, LOG), "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(events).toMatchObject([
      { v: 1, item: WHY, lang: "ru", contentHash },
      { v: 1, item: "8cjwncpr:main", lang: "ru" },
    ]);
  });
});
