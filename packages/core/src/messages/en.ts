import { cliEn } from "./cli-en.js";
import type { Message } from "./types.js";

/**
 * English catalog. It defines the set of keys: the Russian and Polish catalogs are typed against it, so a
 * key missing in any language fails the build, and a parity test checks placeholders and plural forms.
 * Messages name files, rules and counts, never the text of a card.
 */
export const en = {
  "finding.front-matter-missing":
    "No front matter: start the file with a --- block",
  "finding.front-matter-yaml": "Front matter is not valid YAML: fix the syntax",
  "finding.front-matter-schema":
    "Front matter field {field} is missing or invalid",
  "finding.section-missing": "No ## {section} section: add it",
  "finding.topic-file-missing":
    "The topic has no {name}: add it next to index.md",
  "finding.topic-missing":
    "The card is outside a topic: content/{topic}/index.md is missing or invalid",
  "finding.goal-missing":
    "The module is outside a goal: goals/{goal}/index.md is missing or invalid",
  "finding.goal-phase-unknown":
    "Phase {phase} is not among the goal's phases: add it to index.md or change the module's phase",
  "finding.goal-module-duplicate":
    "{other} has the same number or id: rename one of the two files",
  "finding.goal-module-unlisted":
    "The module is not linked from ## Modules in {index}: add a link to it",
  "finding.goal-module-link-missing":
    "{link} in ## Modules leads to no file: fix the link or add the module",
  "finding.goal-focus-multiple":
    "{goal} is already in focus: keep focus: true in one active goal",
  "finding.goal-focus-inactive":
    "focus works only in an active goal, and this one is {status}: remove it or make the goal active",
  "finding.term-row-invalid":
    "The row is not a term: the {cell} cell is empty or unknown",
  "finding.term-duplicate": "The term is already on line {line}: keep one row",
  "finding.term-card-unknown":
    "Card {id} is not a card of this topic: fix the link or clear the Card cell",
  "finding.term-definition-long": {
    count: "count",
    one: "Definition has {count} word, limit {limit}",
    other: "Definition has {count} words, limit {limit}",
  },
  "finding.question-words": {
    count: "count",
    one: "Question has {count} word, limit {limit} for {type}",
    other: "Question has {count} words, limit {limit} for {type}",
  },
  "finding.answer-words": {
    count: "count",
    one: "Answer has {count} word, limit {limit} for {type}",
    other: "Answer has {count} words, limit {limit} for {type}",
  },
  "finding.answer-points": {
    count: "count",
    one: "Answer has {count} point, limit {limit} for {type}",
    other: "Answer has {count} points, limit {limit} for {type}",
  },
  "finding.rubric-missing": "A {type} card needs a ## Rubric section",
  "finding.rubric-items": {
    count: "count",
    one: "Rubric has {count} item, limit {limit}",
    other: "Rubric has {count} items, limit {limit}",
  },
  "finding.rubric-required":
    "Rubric has no required item: mark at least one with (!)",
  "finding.code-lines": {
    count: "count",
    one: "Code block has {count} line, limit {limit}",
    other: "Code block has {count} lines, limit {limit}",
  },
  "finding.code-width": {
    count: "count",
    one: "Code line is {count} character wide, limit {limit}",
    other: "Code line is {count} characters wide, limit {limit}",
  },
  "finding.cloze-gaps":
    "Cloze {variant} hides {count} spans: keep one per variant",
  "finding.cloze-variants": {
    count: "count",
    one: "Cloze card has {count} variant, expected 1 to {limit}",
    other: "Cloze card has {count} variants, expected 1 to {limit}",
  },
  "finding.cloze-unclosed": {
    count: "count",
    one: "{count} cloze gap has no closing }}: close it",
    other: "{count} cloze gaps have no closing }}: close them",
  },
  "finding.vocab-lang-pair": "A vocab card needs langPair in its front matter",
  "finding.vocab-example": "Answer has no example sentence: add one in italics",
  "finding.id-unique": "id {id} is already used in {other}",
  "finding.diagram-svg-missing":
    "No rendered SVG next to this source: run wastech-learn render",
  "finding.diagram-stale":
    "The SVG is older than {source}: run wastech-learn render",
  "finding.summary-link":
    "Sources have no link to a ../summary.md# section: add one",
  "finding.active-edit":
    "{section} of an active card changed by {percent}%: if the meaning changed, retire it and add a new card",
  "finding.translation-lang":
    "@{lang} is not the second language here: ru pairs with en, and lang-* topics have no pair",
  "finding.translation-section":
    "## {section} is not part of a second text: rename it or drop it",
  "finding.translation-incomplete":
    "The two texts differ in parts: there is no ## {section}, add it or drop its pair",
  "finding.translation-cloze":
    "Cloze gaps differ from the primary question: use {expected}",
  "finding.translation-rubric":
    "The two rubrics differ: keep the same number of items and (!) on the same ones",
  "finding.translation-behind":
    "The {changed} text changed since the last commit and the {behind} one did not: check that both say the same",
  "finding.card-id-changed":
    "The id stays {id}: the card's review history is kept under it",
  "finding.preset-invalid":
    "Not a valid wastech-mdlint config: copy the preset that ships with the CLI",
  "finding.preset-drift":
    "Preset rule {rule} (#{position}) is missing or changed: restore it from the CLI preset",

  "finding.diagram-render": "Mermaid could not render this source: {detail}",
  "finding.package-card":
    "Candidate card {card} has a missing or invalid {field}: fix it in the package",
  "finding.package-material":
    "A materials row has a missing or invalid {field}: fix the table row",
  "finding.package-term":
    "A glossary row has a missing or invalid {field}: fix the table row",
  "finding.package-summary-section":
    "Summary section {section} is not in the template: rename it or drop it",
  "count.files": {
    count: "count",
    one: "{count} file",
    other: "{count} files",
  },
  "count.errors": {
    count: "count",
    one: "{count} error",
    other: "{count} errors",
  },
  "count.warnings": {
    count: "count",
    one: "{count} warning",
    other: "{count} warnings",
  },
  "count.topics": {
    count: "count",
    one: "{count} topic",
    other: "{count} topics",
  },
  "count.cards": {
    count: "count",
    one: "{count} card",
    other: "{count} cards",
  },

  "error.path-outside-content": "{subject} is outside the content repository",
  "error.request-id-reused":
    "requestId {subject} was already used for a different call",
  "error.item-not-active": "{subject} is not a review item of an active card",
  "error.topic-exists": "Topic {subject} already exists",
  "error.topic-not-found": "Topic {subject} does not exist",
  "error.card-not-found": "There is no card with id {subject}",
  "error.package-not-found": "There is no learning package at {subject}",
  "error.nothing-to-undo": "There is no review from this device to undo",
  "error.nothing-to-restore":
    "Card {subject} is not deleted since the last commit, so there is nothing to bring back",
  "error.content-changed":
    "{subject} changed while the write was being prepared; nothing was written",
  "error.source-not-found":
    "{subject} is not a topic or card file the app can edit",
  "error.search-index-invalid":
    "The content bundle has a search index this version cannot read",
  "error.id-unavailable":
    "No new id could be made: the random source or the clock gave {subject}",
  "error.goal-not-found": "Goal {subject} does not exist",
  "error.module-not-found": "Module {subject} is not in this goal",
  "error.goal-inactive":
    "Goal {subject} is not active, so it cannot be in focus; the focus stays where it was",
  "error.term-not-found": "Term {subject} is not in the topic's glossary",
  "error.term-has-card":
    "Term {subject} already has a card; nothing was written",
  "error.exercise-changed":
    "The exercises of module {subject} changed in the file; nothing was written",
  "error.input-invalid": "Input field {field} is invalid",
  "error.tool-unknown": "There is no tool named {subject}",
  "error.config-invalid": "{file}: {field} is invalid",
  "error.config-json": "{file} is not valid JSON",
  "hint.config-json": "Fix the syntax of the file and call again",
  "error.event-invalid":
    "A review event has an invalid {field}; nothing was written",
  "error.repository-not-found":
    "No {file} in the content folder this server was started with",
  "error.io-failed": "Cannot read or write {file}",
  "error.render-failed": "Rendering {file} failed",
  "error.scheduler-unsupported":
    "learn.config.json names another scheduler than {expected}",
  "error.unexpected": "Unexpected failure: {detail}",

  "hint.path-outside-content":
    "Pass a path relative to the repository root, without .. or links that lead out of it",
  "hint.request-id-reused":
    "Use a new requestId for a changed call; repeat an id only with the same input",
  "hint.item-not-active":
    "Take items from quiz_next: draft and retired cards are not reviewed",
  "hint.topic-exists":
    "Add to it with add_cards, save_summary and save_materials",
  "hint.topic-not-found":
    "Create it with create_topic first, or find its <domain>/<topic> with search",
  "hint.card-not-found": "Find the card's id with search",
  "hint.package-not-found":
    "Pass the path of a file in inbox/, such as inbox/topic.md",
  "hint.nothing-to-undo":
    "Only reviews recorded with record_review on this device can be undone here",
  "hint.nothing-to-restore":
    "A deletion can be undone only until it is committed; after that, git history keeps the file",
  "hint.content-changed":
    "Someone saved the file in the meantime: call the tool again to build on the new text",
  "hint.source-not-found":
    "Open the file from a topic or a card shown in the app",
  "hint.search-index-invalid":
    "Rebuild the bundle with wastech-learn build or restart wastech-learn serve",
  "hint.id-unavailable":
    "Check the computer's clock and call again; if it happens again, it is a bug in wastech-learn",
  "hint.goal-not-found":
    "Pass the goal's folder name under goals/; goal_status lists the active goals",
  "hint.module-not-found":
    "Take the module's id from goal_status or from its file name, the part after NN-",
  "hint.goal-inactive":
    "Set the goal's status to active first, then put it in focus",
  "hint.term-not-found":
    "Add the term with save_terms first, or take its spelling from the glossary",
  "hint.term-has-card":
    "The card is linked in the term's Card cell; edit it with update_card",
  "hint.exercise-changed":
    "Call goal_status again and use the exercise's current index and text",
  "hint.input-invalid": "Fix that field and call the tool again",
  "hint.tool-unknown": "List the tools to see what this server offers",
  "hint.config-invalid": "Fix the value in the file and call again",
  "hint.event-invalid": "Check the rating and the review item, then call again",
  "hint.repository-not-found":
    "Start the server with --content pointing at a content repository",
  "hint.io-failed": "Check that the file exists and can be written",
  "hint.render-failed":
    "Check that npx can run mermaid-cli on this machine, then call again",
  "hint.scheduler-unsupported":
    "Set srs.scheduler to the version this framework ships with, or update the framework",
  "hint.unexpected":
    "Nothing was written; tell the framework's author what led to it",
  ...cliEn,
} as const satisfies Record<string, Message>;

export type MessageKey = keyof typeof en;
