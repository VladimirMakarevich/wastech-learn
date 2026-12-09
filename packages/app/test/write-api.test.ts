import { describe, expect, it } from "vitest";
import type { Fetch } from "../src/app/data/api";
import { createWriteApi } from "../src/app/data/write-api";

interface Sent {
  readonly path: string;
  readonly method: string | undefined;
  readonly body: unknown;
}

const recording = (
  status: number,
  answer: unknown,
): { readonly fetcher: Fetch; readonly sent: Sent[] } => {
  const sent: Sent[] = [];
  const fetcher: Fetch = (input, init) => {
    sent.push({
      path: input,
      method: init?.method,
      body: JSON.parse(
        typeof init?.body === "string" ? init.body : "null",
      ) as unknown,
    });
    return Promise.resolve(Response.json(answer, { status }));
  };
  return { fetcher, sent };
};

describe("goal writes", () => {
  it("tick an exercise by module, place and text", async () => {
    const { fetcher, sent } = recording(200, { status: "written" });
    const exercise = {
      module: "runtime",
      index: 0,
      text: "Walk through a bounded channel",
      done: true,
    };
    expect(
      await createWriteApi(fetcher).setExercise("interview-prep", exercise),
    ).toEqual({ kind: "written" });
    expect(sent).toEqual([
      {
        path: "/api/goals/interview-prep/exercise",
        method: "POST",
        body: exercise,
      },
    ]);
  });

  it("move the focus and hear a changed exercise as a refusal", async () => {
    const focus = recording(200, { status: "written" });
    await createWriteApi(focus.fetcher).setFocus("polish-b1", true);
    expect(focus.sent).toEqual([
      {
        path: "/api/goals/polish-b1/focus",
        method: "POST",
        body: { focus: true },
      },
    ]);
    const changed = recording(409, { code: "exercise-changed" });
    expect(
      await createWriteApi(changed.fetcher).setExercise("interview-prep", {
        module: "runtime",
        index: 0,
        text: "x",
        done: false,
      }),
    ).toEqual({ kind: "refused", code: "exercise-changed" });
  });
});
