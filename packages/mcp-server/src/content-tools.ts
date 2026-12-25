import {
  addCards,
  createTopic,
  rememberTerm,
  renderDiagram,
  saveDiagram,
  saveGoal,
  saveMaterials,
  saveSummary,
  saveTerms,
  saveTranslation,
  setExercise,
  updateCard,
  validateFiles,
} from "@wastech-learn/content-fs";
import { reportedFindings } from "./respond.js";
import { contentWrite, defineTool, type Tool } from "./tool.js";

const WRITE_NOTE =
  "Validates with wastech-mdlint and check before writing and writes nothing on errors. Pass dryRun: true to see findings and future paths without writing; a real write needs a requestId, and repeating it returns the first result.";

export const contentTools: readonly Tool[] = [
  defineTool(
    "create_topic",
    `Create a topic folder with index.md (key idea, pretest), an empty summary.md template and an empty materials.md. With goal and module (both or neither), the topic joins that module of the goal in the same write: its path is appended to the module's topics unless the module already plans it. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "create_topic", input, () =>
        createTopic(ctx.workspace, input),
      ),
  ),
  defineTool(
    "add_cards",
    `Add cards the learner picked to a topic: new random ids, files cards/<id>.md, links in the topic's ## Cards. In a technical topic pass translation (lang, question, answer, rubric and explanation when the card has them) with the same card in the other language of the ru/en pair: both texts go into one file and share one progress. Call with dryRun first to validate candidates. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "add_cards", input, () =>
        addCards(ctx.workspace, input),
      ),
  ),
  defineTool(
    "update_card",
    `Edit a card by id. A wording fix keeps the id; with meaningChanged: true the card is retired and a successor with a new id gets the new text. fields.translation changes the parts given of the second text; the first translation of a card needs all its parts, and null removes the second text. With meaningChanged the successor has a second text only when translation gives it whole. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "update_card", input, () =>
        updateCard(ctx.workspace, input),
      ),
  ),
  defineTool(
    "save_summary",
    `Write sections of a topic's summary.md by their template names; sections left out keep their text. With merge: true (importing into an existing topic) a section that already has text keeps it and the new text goes under Open questions. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "save_summary", input, () =>
        saveSummary(ctx.workspace, input),
      ),
  ),
  defineTool(
    "save_translation",
    `Write the second language (ru or en, the one the topic is not in) of a topic already captured, in one write: title and sections of summary.<lang>.md by template names without Open questions, keyIdea, and up to 20 cards by id, each with its whole second text. Primary texts are never changed, so due dates and history stay. A new summary.<lang>.md needs title; sections left out keep their text. wastech-learn check lists what has no second language. Show the learner the translation first and save what they confirm. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "save_translation", input, () =>
        saveTranslation(ctx.workspace, input),
      ),
  ),
  defineTool(
    "save_materials",
    `Append materials (title, url, kind, why, status) to a topic's materials.md; links already listed are kept as they are. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "save_materials", input, () =>
        saveMaterials(ctx.workspace, input),
      ),
  ),
  defineTool(
    "save_terms",
    `Create or extend a topic's glossary.md: terms and buzzwords (kind term or buzzword) with one-line definitions in the topic's language, terms spelled as the field writes them. Show the learner the list first and save what they confirm. A new term goes to the end; a term already there (case and diacritics ignored) gets the new kind and definition and keeps its card; nothing is deleted. Answers added, updated and unchanged terms, and elsewhere: the same terms in other topics' glossaries, worth mentioning to the learner. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "save_terms", input, () =>
        saveTerms(ctx.workspace, input),
      ),
  ),
  defineTool(
    "remember_term",
    `Turn a glossary term into a reversed card, term to definition and back, so it enters review: the card, its link in the topic's ## Cards and its id in the term's Card cell are one write. Only when the learner asks to remember the term; a term that already has a card fails with TERM_HAS_CARD. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "remember_term", input, () =>
        rememberTerm(ctx.workspace, input),
      ),
  ),
  defineTool(
    "save_diagram",
    `Save a Mermaid diagram with alt text as diagrams/<name>.mmd and its rendered SVG; returns the Markdown to embed it. A syntax error comes back as a finding. ${WRITE_NOTE}`,
    async (input, ctx) => {
      // Rendered before the write queue: a first render fetches mermaid-cli and can take minutes, and
      // quiz ratings must not wait behind it.
      const rendered = await renderDiagram(ctx.workspace, input);
      return contentWrite(ctx, "save_diagram", input, () =>
        saveDiagram(ctx.workspace, input, rendered),
      );
    },
  ),
  defineTool(
    "save_goal",
    `Create a learning goal under goals/<goal>/ or add to one: passport fields given replace the file's, modules are named by id. lang is the language of the plan's text; studyLang (ru, en or null to remove) is the language its cards are quizzed in. A new id creates modules/NN-<id>.md and its link in ## Modules; for a module already there only the fields given change, addTopics and removeTopics edit its topics, addExercises appends exercises. Exercise marks and modules not named stay as they are; nothing is deleted. focus: true takes the focus off any other goal in the same write; focus: false on the goal in focus leaves no goal in focus. A new module without order goes after every number taken, the call's own included. Answers the goal, the paths written and created; a call that changes nothing is written with no paths. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "save_goal", input, () =>
        saveGoal(ctx.workspace, input),
      ),
  ),
  defineTool(
    "mark_exercise",
    `Tick (done: true, the default) or untick an exercise of a goal module, dated today. Name it by index (from zero among the module's exercises) and the exact text goal_status shows there; if the list changed in the file, the call fails with EXERCISE_CHANGED and writes nothing. An old finding in the module file does not stop a tick; one the tick causes does. ${WRITE_NOTE}`,
    (input, ctx) =>
      contentWrite(ctx, "mark_exercise", input, () =>
        setExercise(ctx.workspace, input),
      ),
  ),
  defineTool(
    "validate",
    "Check files on disk (paths) or drafts (path and content) with wastech-mdlint and check against the whole repository, without writing.",
    async (input, ctx) => {
      const report = await validateFiles(ctx.workspace, input);
      const { findings, omitted } = reportedFindings(report, await ctx.lang());
      return {
        errors: report.errorCount,
        warnings: report.warningCount,
        findings,
        ...(omitted === 0 ? {} : { omitted }),
      };
    },
  ),
  defineTool(
    "search",
    "Search topics, cards and glossary terms by words (lexical, prefixes, Polish without diacritics); filter by kind (topic, card, term; without it topics and cards), domain, card type or status. Use it to find duplicates before proposing cards or terms.",
    async (input, ctx) => {
      const index = await ctx.workspace.searchIndex();
      return {
        hits: index.search(input.query, {
          // Terms only when asked for: a duplicate check before proposing cards must see cards first.
          kinds: input.kind === undefined ? ["topic", "card"] : [input.kind],
          domain: input.domain,
          type: input.type,
          status: input.status,
          limit: input.limit,
        }),
      };
    },
  ),
];
