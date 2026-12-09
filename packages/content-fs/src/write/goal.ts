import {
  GOAL_MODULE_FILE,
  LearnError,
  goalModuleDocument,
  goalPassportDocument,
  readDocument,
  withExerciseMark,
  withFrontMatterValue,
  withGoalModule,
  withGoalPassport,
  withModuleLinks,
  writeDocument,
  type ContentDocument,
  type Goal,
  type GoalModule,
  type ModuleLink,
  type SaveGoalInput,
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
  /** Check and plan without writing, as the chat tools' `dryRun`. */
  readonly dryRun?: boolean | undefined;
}

export interface FocusInput {
  readonly goal: string;
  readonly focus: boolean;
}

export const requireGoal = (snapshot: Snapshot, slug: string): Goal => {
  const goal = snapshot.parsed.model.goals.find(
    (candidate) => candidate.slug === slug,
  );
  if (goal === undefined)
    throw new LearnError("goal-not-found", `Goal ${slug} does not exist`, {
      subject: slug,
    });
  return goal;
};

export const requireModule = (goal: Goal, id: string): GoalModule => {
  const module = goal.modules.find((candidate) => candidate.id === id);
  if (module === undefined)
    throw new LearnError(
      "module-not-found",
      `Goal ${goal.slug} has no module ${id}`,
      { subject: id },
    );
  return module;
};

export const documentOf = (
  snapshot: Snapshot,
  path: string,
): ContentDocument => {
  const document = readDocument(snapshot.files.get(path) ?? "");
  // The model holds only files that parsed, so this means the file changed under the snapshot.
  if (document === undefined)
    throw new LearnError("content-changed", `${path} cannot be read`, {
      file: path,
      subject: path,
    });
  return document;
};

/** Every other passport with `focus: true`, rewritten without the key, as path → text. */
const focusTakenOff = (
  snapshot: Snapshot,
  slug: string,
): (readonly [string, string])[] =>
  snapshot.parsed.model.goals
    .filter(
      (other) => other.slug !== slug && other.index.frontMatter.focus === true,
    )
    .map((other) => [
      other.index.file,
      writeDocument(
        withFrontMatterValue(
          documentOf(snapshot, other.index.file),
          "focus",
          undefined,
        ),
      ),
    ]);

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
  const module = requireModule(goal, input.module);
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
    { dryRun: input.dryRun === true },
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
  const previous = input.focus ? focusTakenOff(snapshot, goal.slug) : [];
  for (const [path, text] of previous) files.set(path, text);
  return applyWrite(
    workspace,
    {
      basis: snapshot,
      files,
      // The other passports change only on the side: an old problem there must not stop the new focus.
      incidental: previous.map(([path]) => path),
      result: { goal: goal.slug, paths: [...files.keys()] },
    },
    { dryRun: false },
  );
};

export interface SavedGoal extends ChangedGoal {
  /** The passport did not exist before this write. */
  readonly created: boolean;
}

interface ModuleFile {
  readonly path: string;
  readonly order: number;
  readonly id: string;
}

// Read from the file names, not the model: a module whose front matter is broken is still the module
// the input names, and a new file next to it would be a duplicate.
const moduleFiles = (snapshot: Snapshot, slug: string): ModuleFile[] =>
  [...snapshot.files.keys()].sort().flatMap((path) => {
    const [, goal, order = "", id = ""] = GOAL_MODULE_FILE.exec(path) ?? [];
    return goal === slug ? [{ path, order: Number(order), id }] : [];
  });

/**
 * Creates a goal or adds to it in one validated write. Passport fields given replace the file's; a
 * module is named by its id: a new id becomes `NN-<id>.md` and a link in `## Modules`, a module already
 * there changes only in the fields given, with topics and exercises added or, for topics, taken out.
 * Exercise marks and modules the input does not name stay byte for byte, and nothing is deleted:
 * removing a module or an exercise is an edit in the editor. `focus: true` takes the focus off every
 * other goal in the same transaction, as `setFocus` does.
 */
export const saveGoal = async (
  workspace: Workspace,
  input: SaveGoalInput,
): Promise<WriteOutcomeOf<SavedGoal>> => {
  const snapshot = await workspace.snapshot();
  const dir = `goals/${input.goal}`;
  const indexPath = `${dir}/index.md`;
  const created = !snapshot.files.has(indexPath);
  if (input.focus === true) {
    // A passport that does not parse has no status to trust, so it is not put in focus either.
    const status =
      input.status ??
      (created
        ? "active"
        : snapshot.parsed.model.goals.find((goal) => goal.slug === input.goal)
            ?.index.frontMatter.status);
    if (status !== "active")
      throw new LearnError(
        "goal-inactive",
        `Goal ${input.goal} is ${status ?? "unreadable"}, not active`,
        { file: indexPath, subject: input.goal },
      );
  }

  // Focus on a goal that is no longer active does nothing and `check` reports it, so a status change
  // away from active takes the key off in the same write unless the input says otherwise.
  const leavingActive =
    input.status !== undefined && input.status !== "active" ? false : undefined;

  const existing = moduleFiles(snapshot, input.goal);
  let next = Math.max(0, ...existing.map((module) => module.order)) + 1;
  const modules = new Map<string, string>();
  const links: ModuleLink[] = [];
  for (const module of input.modules) {
    const found = existing.find((candidate) => candidate.id === module.id);
    if (found !== undefined) {
      // The file keeps its `NN`: moving a module is a rename, which an editor does better than a tool.
      modules.set(
        found.path,
        writeDocument(withGoalModule(documentOf(snapshot, found.path), module)),
      );
      if (module.title !== undefined)
        links.push({ title: module.title, file: found.path });
      continue;
    }
    const order = module.order ?? next;
    next = Math.max(next, order + 1);
    const path = `${dir}/modules/${String(order).padStart(2, "0")}-${module.id}.md`;
    modules.set(path, writeDocument(goalModuleDocument(module)));
    links.push({ title: module.title ?? module.id, file: path });
  }

  const passport = withModuleLinks(
    created
      ? goalPassportDocument(input, {
          created: calendarDate(
            workspace.options.now(),
            snapshot.config.timezone,
          ),
          origin: input.origin,
        })
      : withGoalPassport(documentOf(snapshot, indexPath), {
          ...input,
          focus: input.focus ?? leavingActive,
        }),
    indexPath,
    links,
  );
  const previous =
    input.focus === true ? focusTakenOff(snapshot, input.goal) : [];
  const files = new Map(
    [[indexPath, writeDocument(passport)] as const, ...modules, ...previous]
      // A file the input leaves as it is stays out of the write and out of the answer.
      .filter(([path, text]) => snapshot.files.get(path) !== text),
  );
  return applyWrite(
    workspace,
    {
      basis: snapshot,
      files,
      // The other passports change only on the side: an old problem there must not stop the new focus.
      incidental: previous.map(([path]) => path),
      result: { goal: input.goal, paths: [...files.keys()], created },
    },
    { dryRun: input.dryRun === true },
  );
};
