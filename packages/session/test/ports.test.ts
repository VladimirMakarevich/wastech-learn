import type {
  ContentBundle,
  GoalMeta,
  GoalModuleMeta,
} from "@wastech-learn/core";
import {
  buildQueue,
  replay,
  type QueueCard,
  type SrsConfig,
} from "@wastech-learn/srs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bundleQueueCards, deckFromBundle } from "../src/index.js";
import {
  CONFIG,
  NOW,
  at,
  card,
  contextOf,
  pastReview,
  topic,
  ulid,
} from "./fixtures.js";

type Bundle = Pick<ContentBundle, "topics" | "cards" | "goals">;

const module = (
  id: string,
  topics: readonly string[],
  status: GoalModuleMeta["status"] = "active",
): GoalModuleMeta => ({
  id,
  order: 1,
  phase: "core",
  status,
  title: id,
  outcomeHtml: "",
  topics: topics.map((path) => ({ path, captured: true, title: null })),
  exercises: [],
  file: `goals/prep/modules/${id}.md`,
});

const goal = (
  slug: string,
  modules: readonly GoalModuleMeta[],
  options: { readonly focus?: boolean; readonly status?: GoalMeta["status"] },
): GoalMeta => ({
  slug,
  title: slug,
  lang: "en",
  status: options.status ?? "active",
  focus: options.focus ?? false,
  created: "2026-12-01",
  horizon: null,
  origin: "manual",
  phases: [{ id: "core", title: "Core", parallel: false }],
  whyHtml: "",
  readyWhenHtml: "",
  rhythmHtml: "",
  modules,
  file: `goals/${slug}/index.md`,
});

const TOPICS = [
  topic("arch/new", "2026-11-20"),
  topic("arch/old", "2026-11-01"),
  topic("lang/words", "2026-11-10"),
  topic("lang/later", "2026-11-25"),
];

const CARDS = [
  card("n0000001", "arch/new", "2026-11-20"),
  card("n0000002", "arch/new", "2026-11-21"),
  card("o0000001", "arch/old", "2026-11-02"),
  card("o0000002", "arch/old", "2026-11-01"),
  card("w0000001", "lang/words", "2026-11-10"),
  card("l0000001", "lang/later", "2026-11-25"),
];

// A planned topic comes first in the plan but has no cards; a draft module is not part of the plan yet.
const PREP_MODULES = [
  module("foundations", ["arch/planned", "arch/old"]),
  module("runtime", ["lang/words", "arch/old"]),
  module("next", ["lang/later"], "draft"),
];

const bundleWith = (goals?: readonly GoalMeta[]): Bundle =>
  goals === undefined
    ? { topics: TOPICS, cards: CARDS }
    : { topics: TOPICS, cards: CARDS, goals };

const order = (bundle: Bundle): string[] =>
  bundleQueueCards(bundle).map((entry) => entry.cardId);

const WITHOUT_FOCUS = [
  "l0000001",
  "n0000001",
  "n0000002",
  "w0000001",
  "o0000002",
  "o0000001",
];

describe("the order new cards are introduced in", () => {
  it("without a goal in focus is the newest topic first, as before goals", () => {
    expect(order(bundleWith())).toEqual(WITHOUT_FOCUS);
    expect(
      order(bundleWith([goal("prep", PREP_MODULES, { focus: false })])),
    ).toEqual(WITHOUT_FOCUS);
  });

  it("puts the topics of the goal in focus first, in the order of its modules and topics, draft modules aside", () => {
    expect(
      order(bundleWith([goal("prep", PREP_MODULES, { focus: true })])),
    ).toEqual([
      "o0000002",
      "o0000001",
      "w0000001",
      "l0000001",
      "n0000001",
      "n0000002",
    ]);
  });

  it("ignores a focus on a goal that is not active", () => {
    expect(
      order(
        bundleWith([
          goal("prep", PREP_MODULES, { focus: true, status: "done" }),
        ]),
      ),
    ).toEqual(WITHOUT_FOCUS);
  });

  it("follows the first active goal by slug when two ask for the focus", () => {
    expect(
      order(
        bundleWith([
          goal("b-goal", [module("m", ["arch/old"])], { focus: true }),
          goal("a-goal", [module("m", ["lang/words"])], { focus: true }),
        ]),
      ),
    ).toEqual(["w0000001", ...WITHOUT_FOCUS.filter((id) => id !== "w0000001")]);
  });

  it("still keeps the cards of an archived topic out, even one in focus", () => {
    const bundle: Bundle = {
      topics: TOPICS.map((entry) =>
        entry.path === "arch/old" ? { ...entry, status: "archived" } : entry,
      ),
      cards: CARDS,
      goals: [goal("prep", PREP_MODULES, { focus: true })],
    };
    expect(order(bundle)).toEqual([
      "w0000001",
      "l0000001",
      "n0000001",
      "n0000002",
    ]);
  });

  it("is a reordering of the same cards for any goal in focus", () => {
    const paths = [...TOPICS.map((entry) => entry.path), "arch/planned"];
    fc.assert(
      fc.property(fc.array(fc.subarray(paths), { maxLength: 3 }), (modules) => {
        const focused = bundleQueueCards(
          bundleWith([
            goal(
              "prep",
              modules.map((topics, index) =>
                module(`m${String(index)}`, topics),
              ),
              { focus: true },
            ),
          ]),
        );
        const plain = bundleQueueCards(bundleWith());
        const key = (cards: readonly QueueCard[]): string[] =>
          cards.map((entry) => entry.item).sort();
        expect(key(focused)).toEqual(key(plain));
      }),
      { numRuns: 60, seed: 5 },
    );
  });
});

describe("a focus in the day's queue", () => {
  // One new card a day per domain makes the choice visible; the reviewed card of arch/new is due.
  const config: SrsConfig = {
    ...CONFIG,
    limits: {
      ...CONFIG.limits,
      default: { newPerDay: 1, reviewsPerDay: 150 },
    },
  };
  const events = [
    pastReview("n0000001:main", at(-40), 3, ulid(1)),
    pastReview("w0000001:main", at(-40), 3, ulid(2)),
  ];

  it("changes only which new cards come, within the same limits, with the same due items", async () => {
    const { scheduler } = await contextOf(config);
    const state = replay(events, scheduler, config, NOW);
    const queueOf = (bundle: Bundle) =>
      buildQueue(state, bundleQueueCards(bundle), config, NOW, {
        mode: { kind: "full" },
      });
    const plain = queueOf(bundleWith());
    const focused = queueOf(
      bundleWith([goal("prep", PREP_MODULES, { focus: true })]),
    );
    const fresh = (queue: typeof plain): string[] =>
      queue.entries
        .filter((entry) => entry.kind === "new")
        .map((entry) => entry.item);
    const rest = (queue: typeof plain): string[] =>
      queue.entries
        .filter((entry) => entry.kind !== "new")
        .map((entry) => entry.item);

    expect(fresh(plain)).toEqual(["l0000001:main", "n0000002:main"]);
    expect(fresh(focused)).toEqual(["o0000002:main", "l0000001:main"]);
    expect(rest(focused)).toEqual(rest(plain));
    expect(rest(plain)).toEqual(["n0000001:main", "w0000001:main"]);
    expect(focused.policies).toEqual(plain.policies);
    expect(focused.backlog).toBe(plain.backlog);
  });
});

describe("the deck of a bundle", () => {
  it("knows every text a card has, the primary one first", () => {
    const plain = card("c0000001", "arch/flow", "2026-11-01");
    const { texts } = deckFromBundle({
      topics: [topic("arch/flow", "2026-11-01")],
      cards: [
        plain,
        {
          ...card("c0000002", "arch/flow", "2026-11-01"),
          translation: {
            lang: "ru",
            questionHtml: "",
            reverseHtml: null,
            answerHtml: "",
            rubric: [],
            explanationHtml: "",
            contentHash: "sha256:ru",
          },
        },
      ],
    });
    expect(texts.get("c0000001")).toEqual([
      { lang: "en", contentHash: "sha256:x" },
    ]);
    expect(texts.get("c0000002")).toEqual([
      { lang: "en", contentHash: "sha256:x" },
      { lang: "ru", contentHash: "sha256:ru" },
    ]);
  });
});
