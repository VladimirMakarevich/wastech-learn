import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { seededRng } from "@wastech-learn/srs";
import { checkRepository, openWorkspace, validateFiles } from "../src/index.js";
import { git } from "./git-repo.js";
import { bilingualCopy } from "./helpers.js";

const workspaceAt = (root: string) =>
  openWorkspace({
    root,
    now: () => new Date("2026-12-25T10:00:00Z"),
    random: seededRng(7),
  });

const TOPIC = "content/architecture/backpressure";
const CARD = `${TOPIC}/cards/0d1gjcys.md`;

const committed = async (): Promise<string> => {
  const root = await bilingualCopy();
  await git(root, "init", "-q", "-b", "main");
  await commit(root);
  return root;
};

const commit = async (root: string): Promise<void> => {
  await git(root, "add", "--all");
  await git(
    root,
    "-c",
    "user.name=test",
    "-c",
    "user.email=test@example.invalid",
    "commit",
    "-q",
    "-m",
    "content",
  );
};

const edit = async (
  root: string,
  file: string,
  ...changes: readonly (readonly [string, string])[]
): Promise<void> => {
  let text = await readFile(join(root, file), "utf8");
  for (const [from, to] of changes) {
    expect(text).toContain(from);
    text = text.replace(from, to);
  }
  await writeFile(join(root, file), text);
};

const findingsOf = async (root: string) =>
  (await checkRepository(root)).findings;

const EN = ["can buffer and process", "is able to buffer and process"] as const;
const RU = ["буферизовать и обработать", "принять и обработать"] as const;

describe("check on topics in two languages", () => {
  it("has no findings and lists what is left in one language", async () => {
    const result = await checkRepository(await bilingualCopy());
    expect(result.findings).toEqual([]);
    expect(result.withoutSecondLang).toEqual([
      {
        topic: "architecture/backpressure",
        parts: [],
        cards: [
          "10dkrwp7",
          "1mpw75f3",
          "2by9881r",
          "41tzszha",
          "48431e5b",
          "56z99ms4",
          "5fdbzzng",
          "647aga38",
        ],
      },
      {
        topic: "dotnet/async-await",
        parts: ["key idea", "summary"],
        cards: [
          "7388t2qp",
          "73y2xbmz",
          "7ws01vt6",
          "8cjwncpr",
          "c4tgqvdp",
          "capexe3a",
        ],
      },
    ]);
  });
});

describe("a text that fell behind its pair", () => {
  it.each([
    ["a card's primary text", CARD, EN, { changed: "en", behind: "ru" }],
    ["a card's second text", CARD, RU, { changed: "ru", behind: "en" }],
    [
      "the key idea",
      `${TOPIC}/index.md`,
      ["until memory runs out", "until there is no memory"] as const,
      { changed: "en", behind: "ru" },
    ],
    [
      "a summary section",
      `${TOPIC}/summary.ru.md`,
      ["Поглощает короткие всплески", "Сглаживает всплески"] as const,
      { changed: "ru", behind: "en" },
    ],
  ])(
    "is reported in the edited file for %s",
    async (_name, file, change, params) => {
      const root = await committed();
      await edit(root, file, change);
      const findings = await findingsOf(root);
      expect(findings).toMatchObject([
        { ruleId: "translation-behind", severity: "warning", file, params },
      ]);
      const lines = (await readFile(join(root, file), "utf8")).split("\n");
      expect(lines[(findings[0]?.line ?? 0) - 1]).toMatch(/^## /);
    },
  );

  it("is not reported once both texts changed", async () => {
    const root = await committed();
    await edit(root, CARD, EN, RU);
    await edit(root, `${TOPIC}/summary.md`, [
      "Absorbs short bursts",
      "Smooths bursts",
    ]);
    await edit(root, `${TOPIC}/summary.ru.md`, [
      "Поглощает короткие всплески",
      "Сглаживает всплески",
    ]);
    expect(await findingsOf(root)).toEqual([]);
  });

  it("is not reported for the open questions, the front matter or a commit already made", async () => {
    const root = await committed();
    await edit(
      root,
      `${TOPIC}/summary.md`,
      ["How do gRPC streams expose", "How do gRPC streams show"],
      ["updated: 2026-11-25", "updated: 2026-12-25"],
    );
    expect(await findingsOf(root)).toEqual([]);
    await edit(root, CARD, EN);
    await commit(root);
    expect(await findingsOf(root)).toEqual([]);
  });

  it("is not reported for a translation added after the commit, next to an edit of the primary text", async () => {
    const root = await committed();
    const summary = join(root, `${TOPIC}/summary.ru.md`);
    const translation = await readFile(summary, "utf8");
    await git(root, "rm", "-q", "--cached", `${TOPIC}/summary.ru.md`);
    await git(
      root,
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.invalid",
      "commit",
      "-q",
      "-m",
      "one language",
    );
    await edit(root, `${TOPIC}/summary.md`, [
      "Absorbs short bursts",
      "Smooths bursts",
    ]);
    for (const staged of [false, true]) {
      await writeFile(summary, translation);
      if (staged) await git(root, "add", `${TOPIC}/summary.ru.md`);
      expect(await findingsOf(root)).toEqual([]);
    }
  });

  it("reaches the answer of a tool that checks a draft before writing it", async () => {
    const root = await committed();
    const text = await readFile(join(root, CARD), "utf8");
    const validate = async (content: string) =>
      (
        await validateFiles(workspaceAt(root), {
          drafts: [{ path: CARD, content }],
        })
      ).findings;
    expect(await validate(text.replace(...EN))).toMatchObject([
      { ruleId: "translation-behind", params: { behind: "ru" } },
    ]);
    expect(await validate(text.replace(...EN).replace(...RU))).toEqual([]);
  });
});

describe("the mdlint preset on second texts", () => {
  const lintOf = async (path: string, content: (text: string) => string) => {
    const root = await bilingualCopy();
    const { lint } = await validateFiles(workspaceAt(root), {
      drafts: [
        { path, content: content(await readFile(join(root, path), "utf8")) },
      ],
    });
    return lint.map(({ ruleId, severity }) => [ruleId, severity]);
  };

  it("accepts the files of the format", async () => {
    for (const file of [CARD, `${TOPIC}/summary.ru.md`, `${TOPIC}/index.md`])
      expect(await lintOf(file, (text) => text)).toEqual([]);
  });

  it("wants the second text after the primary one", async () => {
    expect(
      await lintOf(CARD, (text) =>
        text.replace(
          "## Question\n",
          "## Answer@ru\n\nОтвет.\n\n## Question\n",
        ),
      ),
    ).toContainEqual(["SEC-002", "error"]);
  });

  it("wants every template section in a second summary", async () => {
    expect(
      await lintOf(`${TOPIC}/summary.ru.md`, (text) =>
        text.replace("## Trade-offs", "## Tradeoffs"),
      ),
    ).toContainEqual(["SEC-001", "error"]);
  });

  it("refuses a yes/no question in the second language too", async () => {
    expect(
      await lintOf(CARD, (text) =>
        text.replace(
          "[Streaming] Зачем консюмер",
          "[Streaming] Можно ли, чтобы консюмер",
        ),
      ),
    ).toEqual([["LEARN-NO-YESNO", "error"]]);
  });
});
