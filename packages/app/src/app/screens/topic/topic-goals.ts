import type { ContentLang, GoalMeta } from "@wastech-learn/core";

/** A goal whose modules take this topic in, with the numbers of those modules. */
export interface TopicGoal {
  readonly slug: string;
  readonly title: string;
  readonly lang: ContentLang;
  readonly modules: readonly number[];
}

/**
 * The goals a topic belongs to, in the bundle's order, each with every module that names the topic. An
 * archived goal is out of sight here as an archived topic is on Home; a finished one still says where the
 * topic was learned.
 */
export const topicGoals = (
  goals: readonly GoalMeta[],
  path: string,
): readonly TopicGoal[] =>
  goals.flatMap((goal) => {
    if (goal.status === "archived") return [];
    const modules = goal.modules
      .filter((module) => module.topics.some((topic) => topic.path === path))
      .map((module) => module.order)
      .sort((a, b) => a - b);
    return modules.length === 0
      ? []
      : [{ slug: goal.slug, title: goal.title, lang: goal.lang, modules }];
  });
