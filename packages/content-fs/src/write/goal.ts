import {
  LearnError,
  readDocument,
  withExerciseMark,
  withFrontMatterValue,
  writeDocument,
  type ContentDocument,
  type Goal,
} from "@wastech-learn/core";
import { calendarDate, type Snapshot, type Workspace } from "../workspace.js";
import { applyWrite, type WriteOutcomeOf } from "./apply.js";

export interface ChangedGoal {
  readonly goal: string;
  readonly paths: readonly string[];
}

export interface ExerciseInput {
  readonly goal: string;
  readonly module: string;
  /** Place among the module's exercises, from zero. */
  readonly index: number;
  /** The text the caller saw at that place. */
  readonly text: string;
  readonly done: boolean;
}

export interface FocusInput {
  readonly goal: string;
  readonly focus: boolean;
}

const requireGoal = (snapshot: Snapshot, slug: string): Goal => {
  const goal = snapshot.parsed.model.goals.find(
    (candidate) => candidate.slug === slug,
  );
  if (goal === undefined)
    throw new LearnError("goal-not-found", `Goal ${slug} does not exist`, {
      subject: slug,
    });
  return goal;
};

const documentOf = (snapshot: Snapshot, path: string): ContentDocument => {
  const document = readDocument(snapshot.files.get(path) ?? "");
  // The model holds only files that parsed, so this means the file changed under the snapshot.
  if (document === undefined)
    throw new LearnError("content-changed", `${path} cannot be read`, {
      file: path,
      subject: path,
    });
  return document;
};

/**
 * Ticks or unticks one exercise of a module, dated today in the learner's zone. The exercise is named by
 * its place and its text: an exercise has no id, and a list edited in an editor since the caller read
 * it is refused with `exercise-changed` instead of ticking whatever now stands at that place.
 */
export const setExercise = async (
  workspace: Workspace,
  input: ExerciseInput,
): Promise<WriteOutcomeOf<ChangedGoal>> => {
  const snapshot = await workspace.snapshot();
  const goal = requireGoal(snapshot, input.goal);
  const module = goal.modules.find(
    (candidate) => candidate.id === input.module,
  );
  if (module === undefined)
    throw new LearnError(
      "module-not-found",
      `Goal ${goal.slug} has no module ${input.module}`,
      { subject: input.module },
    );
  const edited = withExerciseMark(documentOf(snapshot, module.file), {
    index: input.index,
    text: input.text,
    done: input.done,
    date: calendarDate(workspace.options.now(), snapshot.config.timezone),
  });
  if (edited === undefined)
    throw new LearnError(
      "exercise-changed",
      `Exercise ${String(input.index)} of ${module.file} is not the one asked for`,
      { file: module.file, subject: module.id },
    );
  return applyWrite(
    workspace,
    {
      basis: snapshot,
      files: new Map([[module.file, writeDocument(edited)]]),
      result: { goal: goal.slug, paths: [module.file] },
    },
    { dryRun: false },
  );
};

/**
 * Puts a goal in focus or takes it out. A new focus takes `focus` off every other passport that has it in
 * the same transaction, so there is never a moment with two goals in focus or none by accident.
 */
export const setFocus = async (
  workspace: Workspace,
  input: FocusInput,
): Promise<WriteOutcomeOf<ChangedGoal>> => {
  const snapshot = await workspace.snapshot();
  const goal = requireGoal(snapshot, input.goal);
  // Focus on a draft, done or archived goal does not act, so taking it from the active goal would
  // leave no goal in focus at all.
  if (input.focus && goal.index.frontMatter.status !== "active")
    throw new LearnError(
      "goal-inactive",
      `Goal ${goal.slug} is ${goal.index.frontMatter.status}, not active`,
      { file: goal.index.file, subject: goal.slug },
    );
  const files = new Map<string, string>([
    [
      goal.index.file,
      writeDocument(
        withFrontMatterValue(
          documentOf(snapshot, goal.index.file),
          "focus",
          input.focus ? true : undefined,
        ),
      ),
    ],
  ]);
  const previous = input.focus
    ? snapshot.parsed.model.goals.filter(
        (other) =>
          other.slug !== goal.slug && other.index.frontMatter.focus === true,
      )
    : [];
  for (const other of previous)
    files.set(
      other.index.file,
      writeDocument(
        withFrontMatterValue(
          documentOf(snapshot, other.index.file),
          "focus",
          undefined,
        ),
      ),
    );
  return applyWrite(
    workspace,
    {
      basis: snapshot,
      files,
      // The other passports change only on the side: an old problem there must not stop the new focus.
      incidental: previous.map((other) => other.index.file),
      result: { goal: goal.slug, paths: [...files.keys()] },
    },
    { dryRun: false },
  );
};
