import type {
  ContentBundle,
  GoalExerciseMeta,
  GoalMeta,
  GoalModuleMeta,
  ReviewEvent,
} from "@wastech-learn/core";
import { deckFromBundle } from "@wastech-learn/session";
import { createScheduler, replay } from "@wastech-learn/srs";
import type { LibrarySnapshot } from "../src/app/data/snapshot";
import { BUNDLE, CONFIG, review } from "./snapshot";

export const NOW = new Date("2026-11-26T09:00:00.000Z");

export const module = (
  fields: Pick<GoalModuleMeta, "id" | "order" | "phase"> &
    Partial<GoalModuleMeta>,
): GoalModuleMeta => ({
  status: "active",
  title: fields.id,
  outcomeHtml: "",
  topics: [],
  exercises: [],
  file: `goals/prep/modules/0${String(fields.order)}-${fields.id}.md`,
  ...fields,
});

export const exercise = (
  text: string,
  done: boolean,
  plain = text,
): GoalExerciseMeta => ({
  text,
  plain,
  html: text,
  done,
  doneOn: done ? "2026-11-20" : null,
});

export const goal = (
  fields: Pick<GoalMeta, "slug"> & Partial<GoalMeta>,
): GoalMeta => ({
  title: fields.slug,
  lang: "en",
  status: "active",
  focus: false,
  created: "2026-11-01",
  horizon: null,
  origin: "manual",
  phases: [],
  whyHtml: "",
  readyWhenHtml: "",
  rhythmHtml: "",
  modules: [],
  file: `goals/${fields.slug}/index.md`,
  ...fields,
});

/**
 * Phases `start`, `core` and a parallel `weekly`. In `core` the draft `ai` has the lower number but is
 * shown after `runtime`; `stray` names a phase the passport lacks. `arch/capacity` and `arch/evals` are
 * planned.
 */
export const PREP = goal({
  slug: "prep",
  title: "Prep",
  focus: true,
  horizon: "2027-02-15",
  phases: [
    { id: "start", title: "Start", parallel: false },
    { id: "core", title: "Core", parallel: false },
    { id: "weekly", title: "Weekly", parallel: true },
  ],
  modules: [
    module({
      id: "basics",
      order: 1,
      phase: "start",
      title: "Basics",
      topics: [
        { path: "arch/flow", captured: true, title: "Flow" },
        { path: "arch/capacity", captured: false, title: "Capacity" },
      ],
      exercises: [exercise("Draw the buffer", true)],
    }),
    module({
      id: "ai",
      order: 2,
      phase: "core",
      status: "draft",
      topics: [{ path: "arch/evals", captured: false, title: null }],
    }),
    module({
      id: "runtime",
      order: 3,
      phase: "core",
      title: "Runtime",
      topics: [
        { path: "lang-pl/words", captured: true, title: "Words" },
        { path: "arch/flow", captured: true, title: "Flow" },
      ],
      exercises: [exercise("Walk through a channel", false)],
    }),
    module({
      id: "defense",
      order: 4,
      phase: "weekly",
      title: "Defense",
      exercises: [exercise("Mock interview", false)],
    }),
    module({ id: "stray", order: 5, phase: "later" }),
  ],
});

export const GOALS: readonly GoalMeta[] = [
  goal({ slug: "a-done", status: "done" }),
  goal({ slug: "b-draft", status: "draft" }),
  goal({ slug: "c-active" }),
  PREP,
  goal({ slug: "z-archived", status: "archived" }),
];

export const snapshot = async (
  goals: readonly GoalMeta[],
  events: readonly ReviewEvent[] = [],
  now = NOW,
): Promise<LibrarySnapshot> => {
  const bundle: ContentBundle = { ...BUNDLE, goals };
  const scheduler = await createScheduler(CONFIG);
  return {
    now,
    bundle,
    context: { scheduler, config: CONFIG },
    deck: deckFromBundle(bundle),
    events,
    state: replay(events, scheduler, CONFIG, now),
    estimates: { byType: { basic: 8_000 } },
    answeredHash: new Map(),
  };
};

export const REVIEWED = [
  review(
    "a0000001:main",
    "2026-11-20T09:00:00.000Z",
    "01KB0000000000000000000001",
  ),
];
