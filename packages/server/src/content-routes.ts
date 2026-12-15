import {
  deleteCard,
  rememberTerm,
  restoreCard,
  setCardStatus,
  setExercise,
  setFocus,
  setTopicStatus,
  type WriteOutcomeOf,
  type Workspace,
} from "@wastech-learn/content-fs";
import {
  CONTENT_WRITE_FAILURE_CODES,
  cardIdParamSchema,
  cardStatusBodySchema,
  emptyBodySchema,
  goalExerciseBodySchema,
  goalFocusBodySchema,
  isLearnError,
  kebabParamSchema,
  termRememberBodySchema,
  topicStatusBodySchema,
  type ContentBundle,
  type GoalMeta,
} from "@wastech-learn/core";
import { Hono, type Context } from "hono";
import { parseBody } from "./body.js";
import type { ChangeHub } from "./changes.js";
import { limitBody } from "./guard.js";

export interface ContentRouteDeps {
  readonly workspace: Workspace;
  readonly hub: ChangeHub;
  /** The last bundle that built, after the first build finished. */
  readonly bundle: () => Promise<ContentBundle | undefined>;
}

// A missing card, topic, goal or module is a missing resource, as a malformed id in the URL is; the
// other codes mean the request was fine but the repository's state stopped it.
const NOT_FOUND_CODES: readonly string[] = [
  "card-not-found",
  "topic-not-found",
  "goal-not-found",
  "module-not-found",
  "term-not-found",
];

const GOAL_NOT_FOUND = { code: "goal-not-found" } as const;

/**
 * Archiving, returning and deleting a card, archiving a topic, turning a glossary term into a card,
 * ticking an exercise and moving a goal's focus, from the app: the same validated writes the MCP tools use, queued with git. The watcher sees
 * the files change and rebuilds the bundle.
 */
export const contentRoutes = ({
  workspace,
  hub,
  bundle,
}: ContentRouteDeps): Hono => {
  const api = new Hono();

  // A content write from the app takes the same queue as git, and answers in the app's terms: written,
  // blocked with the findings that stopped it, or the code of the reason nothing was tried.
  const contentWrite = async (
    c: Context,
    write: () => Promise<WriteOutcomeOf<unknown>>,
  ): Promise<Response> => {
    try {
      const outcome = await workspace.exclusive(write);
      if (outcome.status !== "written")
        return c.json(
          {
            status: "blocked",
            findings: outcome.report.findings,
            lint: outcome.report.lint,
          },
          409,
        );
      hub.publish({ type: "git-changed" });
      return c.json({ status: "written" });
    } catch (error) {
      if (
        isLearnError(error) &&
        CONTENT_WRITE_FAILURE_CODES.some((code) => code === error.code)
      )
        return c.json(
          { code: error.code },
          NOT_FOUND_CODES.includes(error.code) ? 404 : 409,
        );
      throw error;
    }
  };

  /**
   * The goal a write names, only if the app was shown it: the server writes goal files the last bundle
   * listed and nothing a crafted URL could point at.
   */
  const shownGoal = async (c: Context): Promise<GoalMeta | undefined> => {
    // Matched exactly against the slugs the bundle holds, which come from folder names on disk: any
    // folder name is a goal, and nothing outside that list can be named.
    const slug = c.req.param("slug");
    return (await bundle())?.goals?.find((goal) => goal.slug === slug);
  };

  // A goal folder that leads out of the repository through a link is, for the app, no goal at all.
  const goalWrite = async (
    c: Context,
    write: () => Promise<WriteOutcomeOf<unknown>>,
  ): Promise<Response> => {
    try {
      return await contentWrite(c, write);
    } catch (error) {
      if (isLearnError(error) && error.code === "path-outside-content")
        return c.json(GOAL_NOT_FOUND, 404);
      throw error;
    }
  };

  const cardIdOf = (c: Context): string | undefined => {
    const parsed = cardIdParamSchema.safeParse(c.req.param("id"));
    return parsed.success ? parsed.data : undefined;
  };

  api.post("/cards/:id/status", limitBody(), async (c) => {
    const id = cardIdOf(c);
    if (id === undefined) return c.json({ code: "card-not-found" }, 404);
    const body = await parseBody(c, cardStatusBodySchema);
    if (!body.ok) return body.response;
    return contentWrite(c, () =>
      setCardStatus(workspace, id, body.value.status),
    );
  });

  api.delete("/cards/:id", limitBody(), async (c) => {
    const id = cardIdOf(c);
    if (id === undefined) return c.json({ code: "card-not-found" }, 404);
    const body = await parseBody(c, emptyBodySchema);
    if (!body.ok) return body.response;
    return contentWrite(c, () => deleteCard(workspace, id));
  });

  api.post("/cards/:id/restore", limitBody(), async (c) => {
    const id = cardIdOf(c);
    if (id === undefined) return c.json({ code: "card-not-found" }, 404);
    const body = await parseBody(c, emptyBodySchema);
    if (!body.ok) return body.response;
    return contentWrite(c, () => restoreCard(workspace, id));
  });

  api.post("/topics/:domain/:topic/status", limitBody(), async (c) => {
    const domain = kebabParamSchema.safeParse(c.req.param("domain"));
    const topic = kebabParamSchema.safeParse(c.req.param("topic"));
    if (!domain.success || !topic.success)
      return c.json({ code: "topic-not-found" }, 404);
    const body = await parseBody(c, topicStatusBodySchema);
    if (!body.ok) return body.response;
    return contentWrite(c, () =>
      setTopicStatus(
        workspace,
        `${domain.data}/${topic.data}`,
        body.value.status,
      ),
    );
  });

  api.post("/topics/:domain/:topic/terms/remember", limitBody(), async (c) => {
    const path = `${c.req.param("domain")}/${c.req.param("topic")}`;
    // Only a glossary the app was shown is written; a crafted path names no topic at all.
    const shown = (await bundle())?.topics.find(
      (topic) => topic.path === path && topic.glossary !== undefined,
    );
    if (shown === undefined) return c.json({ code: "topic-not-found" }, 404);
    const body = await parseBody(c, termRememberBodySchema);
    if (!body.ok) return body.response;
    return contentWrite(c, () =>
      rememberTerm(workspace, {
        topic: shown.path,
        term: body.value.term,
        origin: "manual",
      }),
    );
  });

  api.post("/goals/:slug/exercise", limitBody(), async (c) => {
    const goal = await shownGoal(c);
    if (goal === undefined) return c.json(GOAL_NOT_FOUND, 404);
    const body = await parseBody(c, goalExerciseBodySchema);
    if (!body.ok) return body.response;
    if (!goal.modules.some((module) => module.id === body.value.module))
      return c.json({ code: "module-not-found" }, 404);
    return goalWrite(c, () =>
      setExercise(workspace, { goal: goal.slug, ...body.value }),
    );
  });

  api.post("/goals/:slug/focus", limitBody(), async (c) => {
    const goal = await shownGoal(c);
    if (goal === undefined) return c.json(GOAL_NOT_FOUND, 404);
    const body = await parseBody(c, goalFocusBodySchema);
    if (!body.ok) return body.response;
    return goalWrite(c, () =>
      setFocus(workspace, { goal: goal.slug, focus: body.value.focus }),
    );
  });

  return api;
};
