import {
  LearnError,
  MATERIALS_TITLE_SUFFIX,
  materialsDocument,
  summaryDocument,
  summaryTemplateFor,
  topicIndexDocument,
  withFrontMatterValue,
  withGoalModule,
  writeDocument,
  type AppTopicStatus,
  type CreateTopicInput,
} from "@wastech-learn/core";
import { calendarDate, type Snapshot, type Workspace } from "../workspace.js";
import { applyWrite, type WriteOutcomeOf } from "./apply.js";
import { documentOf, requireGoal, requireModule } from "./goal.js";
import { requireTopic, topicDir } from "./topic-paths.js";

export interface CreatedTopic {
  readonly topic: string;
  readonly paths: readonly string[];
}

/**
 * The module file with the topic's path at the end of `topics`, as path → text, or nothing when the module
 * already plans this path: then the new topic counts as captured without any edit to the goal.
 */
const moduleWithTopic = (
  snapshot: Snapshot,
  goalSlug: string,
  moduleId: string,
  topic: string,
): readonly [string, string] | undefined => {
  const module = requireModule(requireGoal(snapshot, goalSlug), moduleId);
  if (module.topics.some((entry) => entry.path === topic)) return undefined;
  return [
    module.file,
    writeDocument(
      withGoalModule(documentOf(snapshot, module.file), {
        id: module.id,
        addTopics: [topic],
      }),
    ),
  ];
};

/**
 * Creates a topic: its `index.md` with the key idea and pretest, plus a `summary.md` with every section of
 * its template still empty and a `materials.md` with an empty table. The three files are a topic only
 * together, and `check` reports a topic without its summary or materials as an error; empty sections are
 * warnings, the honest state of a summary not written yet.
 */
export const createTopic = async (
  workspace: Workspace,
  input: CreateTopicInput,
): Promise<WriteOutcomeOf<CreatedTopic>> => {
  const snapshot = await workspace.snapshot();
  const topic = `${input.domain}/${input.topic}`;
  const dir = topicDir(topic);
  if (snapshot.files.has(`${dir}/index.md`)) {
    throw new LearnError("topic-exists", `Topic ${topic} already exists`, {
      subject: topic,
    });
  }
  // Looked up before anything is planned: a goal or module that is not there refuses the whole call.
  const module =
    input.goal === undefined || input.module === undefined
      ? undefined
      : moduleWithTopic(snapshot, input.goal, input.module, topic);
  const today = calendarDate(workspace.options.now(), snapshot.config.timezone);
  const files = new Map<string, string>([
    [
      `${dir}/index.md`,
      writeDocument(
        topicIndexDocument({
          frontMatter: {
            title: input.title,
            domain: input.domain,
            lang: input.lang,
            status: "active",
            familiarity: input.familiarity,
            created: today,
            origin: input.origin,
            tags: input.tags,
            related: input.related,
          },
          keyIdea: input.keyIdea,
          pretest: input.pretest,
          cards: [],
        }),
      ),
    ],
  ]);
  // A summary or materials file left from an earlier attempt is the author's text and stays.
  if (!snapshot.files.has(`${dir}/summary.md`)) {
    files.set(
      `${dir}/summary.md`,
      writeDocument(
        summaryDocument({
          title: input.title,
          status: "draft",
          updated: today,
          template: summaryTemplateFor(input.domain),
          sections: {},
        }),
      ),
    );
  }
  if (!snapshot.files.has(`${dir}/materials.md`)) {
    files.set(
      `${dir}/materials.md`,
      writeDocument(
        materialsDocument({
          title: `${input.title}: ${MATERIALS_TITLE_SUFFIX[input.lang]}`,
          updated: today,
          items: [],
        }),
      ),
    );
  }
  if (module !== undefined) files.set(module[0], module[1]);
  return applyWrite(
    workspace,
    {
      basis: snapshot,
      files,
      // The module only gains a line: an old problem in it must not stop the capture.
      incidental: module === undefined ? [] : [module[0]],
      result: { topic, paths: [...files.keys()] },
    },
    { dryRun: input.dryRun === true },
  );
};

/**
 * Archives or returns a topic by the `status` in its index. An archived topic keeps its files and its
 * history; only the queue stops offering its cards, so archiving is undone by one more write.
 */
export const setTopicStatus = async (
  workspace: Workspace,
  topic: string,
  status: AppTopicStatus,
): Promise<WriteOutcomeOf<CreatedTopic>> => {
  const snapshot = await workspace.snapshot();
  const files = requireTopic(snapshot, topic);
  return applyWrite(
    workspace,
    {
      basis: snapshot,
      files: new Map([
        [
          files.indexPath,
          writeDocument(withFrontMatterValue(files.index, "status", status)),
        ],
      ]),
      result: { topic, paths: [files.indexPath] },
    },
    { dryRun: false },
  );
};
