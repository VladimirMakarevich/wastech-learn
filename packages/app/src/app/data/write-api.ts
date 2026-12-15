import {
  gitFailureSchema,
  gitStateSchema,
  gitSyncResultSchema,
  parseContentWriteAnswer,
  parseSourceSaveAnswer,
  sourceFileSchema,
  type AppCardStatus,
  type AppTopicStatus,
  type ContentWriteAnswer,
  type GitFailure,
  type GitState,
  type GitSyncResult,
  type GoalExerciseBody,
  type SourceFile,
  type SourceSaveAnswer,
  type SourceSaveBody,
} from "@wastech-learn/core";
import { ApiError, type Fetch } from "./api";

/** A Sync or Pull as the app shows it: what happened, or why nothing (or only part) happened. */
export type SyncAnswer =
  | { readonly ok: true; readonly result: GitSyncResult }
  | { readonly ok: false; readonly failure: GitFailure };

/**
 * A card, topic or goal write: on disk, stopped by the checks with their findings, or not tried for a reason
 * the server names by code (the file changed meanwhile, the card is gone, nothing to bring back).
 */
export type WriteAnswer = ContentWriteAnswer;

export interface WriteApi {
  readonly gitState: () => Promise<GitState>;
  readonly sync: (message: string) => Promise<SyncAnswer>;
  readonly pull: () => Promise<SyncAnswer>;
  readonly cardStatus: (
    id: string,
    status: AppCardStatus,
  ) => Promise<WriteAnswer>;
  readonly deleteCard: (id: string) => Promise<WriteAnswer>;
  readonly restoreCard: (id: string) => Promise<WriteAnswer>;
  readonly topicStatus: (
    topic: string,
    status: AppTopicStatus,
  ) => Promise<WriteAnswer>;
  /** Ticks or unticks an exercise named by its module, its place from zero and the text the screen shows. */
  readonly setExercise: (
    goal: string,
    exercise: GoalExerciseBody,
  ) => Promise<WriteAnswer>;
  /** Puts a goal in focus, taking it from the goal that had it, or takes it out of focus. */
  readonly setFocus: (goal: string, focus: boolean) => Promise<WriteAnswer>;
  /** Turns a glossary term of a topic into a two-way card linked from the term. */
  readonly rememberTerm: (topic: string, term: string) => Promise<WriteAnswer>;
  /** A topic or card file as text, with the version a save names; a file the app may not edit is a 404. */
  readonly source: (path: string) => Promise<SourceFile>;
  readonly saveSource: (body: SourceSaveBody) => Promise<SourceSaveAnswer>;
}

const invalid = (what: string): ApiError =>
  new ApiError("response-invalid", 200, `The server sent an unusable ${what}`);

const bodyOf = async (response: Response): Promise<unknown> => {
  try {
    return (await response.json()) as unknown;
  } catch {
    // An empty or broken body: the status code alone says what happened.
    return undefined;
  }
};

/** A card or topic write's answer, through core's schema, so server and app agree on one shape. */
export const parseWriteAnswer = (status: number, raw: unknown): WriteAnswer => {
  const answer = parseContentWriteAnswer(raw);
  if (answer === undefined || (answer.kind === "written" && status !== 200))
    throw invalid("write answer");
  return answer;
};

// Every answer of a save the editor knows how to show, a text over the body limit (413) among them;
// anything else is a failure of the call itself.
const SAVE_STATUSES = [200, 400, 404, 409, 413, 422];

/** A save's answer, through core's schema, so server and app agree on one shape. */
export const parseSaveAnswer = (
  status: number,
  raw: unknown,
): SourceSaveAnswer => {
  const answer = parseSourceSaveAnswer(raw);
  if (answer === undefined || (answer.kind === "saved") !== (status === 200))
    throw invalid("save answer");
  return answer;
};

/** A Sync or Pull answer, through core's schemas, so server and app agree on one shape. */
export const parseSyncAnswer = (status: number, raw: unknown): SyncAnswer => {
  if (status === 200) {
    const result = gitSyncResultSchema.safeParse(raw);
    if (result.success) return { ok: true, result: result.data };
  } else {
    const failure = gitFailureSchema.safeParse(raw);
    if (failure.success) return { ok: false, failure: failure.data };
  }
  throw invalid("sync answer");
};

/**
 * The calls that change the content repository: Sync, Pull and the card, topic and goal writes. Every one is a
 * JSON body from this page, which is what the server's guard lets through.
 */
export const createWriteApi = (fetcher: Fetch): WriteApi => {
  const call = async (
    path: string,
    method: string,
    body?: unknown,
  ): Promise<Response> => {
    try {
      return await fetcher(path, {
        method,
        ...(body === undefined
          ? {}
          : {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }),
      });
    } catch (error) {
      throw new ApiError(
        "unreachable",
        0,
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  const write = async (
    path: string,
    method: string,
    body: unknown,
  ): Promise<WriteAnswer> => {
    const response = await call(path, method, body);
    if (![200, 404, 409].includes(response.status))
      throw new ApiError(
        "http",
        response.status,
        `HTTP ${String(response.status)}`,
      );
    return parseWriteAnswer(response.status, await bodyOf(response));
  };

  const git = async (path: string, body: unknown): Promise<SyncAnswer> => {
    const response = await call(path, "POST", body);
    if (response.status !== 200 && response.status !== 409)
      throw new ApiError(
        "http",
        response.status,
        `HTTP ${String(response.status)}`,
      );
    return parseSyncAnswer(response.status, await bodyOf(response));
  };

  return {
    gitState: async () => {
      const response = await call("/api/git", "GET");
      if (!response.ok)
        throw new ApiError(
          "http",
          response.status,
          `HTTP ${String(response.status)}`,
        );
      const parsed = gitStateSchema.safeParse(await bodyOf(response));
      if (!parsed.success) throw invalid("git state");
      return parsed.data;
    },
    sync: (message) => git("/api/git/sync", { message }),
    pull: () => git("/api/git/pull", {}),
    cardStatus: (id, status) =>
      write(`/api/cards/${encodeURIComponent(id)}/status`, "POST", { status }),
    deleteCard: (id) =>
      write(`/api/cards/${encodeURIComponent(id)}`, "DELETE", {}),
    restoreCard: (id) =>
      write(`/api/cards/${encodeURIComponent(id)}/restore`, "POST", {}),
    source: async (path) => {
      const response = await call(
        `/api/source?path=${encodeURIComponent(path)}`,
        "GET",
      );
      if (response.status === 404)
        throw new ApiError("source-not-found", 404, "HTTP 404");
      if (!response.ok)
        throw new ApiError(
          "http",
          response.status,
          `HTTP ${String(response.status)}`,
        );
      const parsed = sourceFileSchema.safeParse(await bodyOf(response));
      if (!parsed.success) throw invalid("source");
      return parsed.data;
    },
    saveSource: async (body) => {
      const response = await call("/api/source", "PUT", body);
      if (!SAVE_STATUSES.includes(response.status))
        throw new ApiError(
          "http",
          response.status,
          `HTTP ${String(response.status)}`,
        );
      return parseSaveAnswer(response.status, await bodyOf(response));
    },
    setExercise: (goal, exercise) =>
      write(
        `/api/goals/${encodeURIComponent(goal)}/exercise`,
        "POST",
        exercise,
      ),
    setFocus: (goal, focus) =>
      write(`/api/goals/${encodeURIComponent(goal)}/focus`, "POST", { focus }),
    topicStatus: (topic, status) => {
      const [domain = "", name = ""] = topic.split("/");
      return write(
        `/api/topics/${encodeURIComponent(domain)}/${encodeURIComponent(name)}/status`,
        "POST",
        { status },
      );
    },
    rememberTerm: (topic, term) => {
      const [domain = "", name = ""] = topic.split("/");
      return write(
        `/api/topics/${encodeURIComponent(domain)}/${encodeURIComponent(name)}/terms/remember`,
        "POST",
        { term },
      );
    },
  };
};
