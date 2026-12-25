---
name: learn-goal
description: Turn a conversation about a learning plan - an interview, an exam, a new stack, a language level - into a goal in the wastech-learn content repository, or extend a goal already there - a passport with why, ready-when, horizon, rhythm and phases, and modules with an outcome, topics and exercises - shown as a draft the learner edits and confirms, then written only through the wastech-learn MCP tools, which validate it first. Use when the user wants a study plan kept - "make a plan for the interview", "save this plan as a goal", "add a module to my goal", "focus on this goal", "составь план подготовки", "сохрани план как цель", "добавь модуль в цель", "zrób plan nauki", "zapisz plan jako cel". Not for capturing one topic (learn-capture) or a review session (learn-quiz).
compatibility: Needs the wastech-learn MCP server (@wastech-learn/mcp-server) in the content repository.
---

# learn-goal

A plan the learner owns: the AI proposes the shape, the learner decides every module, topic and exercise, and nothing is written before they confirm the draft. Progress is never written: the app and `goal_status` compute it from the content and the review log.

## Ground rules

- Speak the user's language. Write the goal - title, why, outcomes, exercises - in the goal's `lang`; terms of the craft stay in English.
- Ask one question at a time and only for what the conversation has not settled. A plan pasted from another chat is a draft to map, not to rewrite.
- Short replies: no preambles, no recaps. Every message costs the subscription.
- Calm wording: no "you are behind", no streaks, no counts of missed days. A horizon is a date to plan around, not a deadline to warn about.
- Name the client you run in: `origin` is `claude-code` in Claude Code and `codex` in Codex.
- Write only through the MCP tools. A write takes a `requestId` unique to it, such as `goal-<slug>-<YYYYMMDD-HHMM>`; repeat an id only to retry the same call.

## Steps

1. **Look first.** `goal_status` lists the active goals, the one in focus first. If the plan belongs to one of them, extend it (step 7) instead of creating a second goal; a goal in any status is read with `goal_status` and its `goal`. When the plan sounds familiar but no active goal matches, ask the learner whether it is a draft, done or archived goal, and read that one with its slug before creating anything.
2. **Passport.** Settle the slug (kebab-case, English even for a ru or pl goal), `title`, `lang` (the language of the plan's text), the horizon (a date, optional), the phases in order (`id`, `title`, `parallel: true` for a line that runs alongside the main one, such as weekly practice), Why, Ready when (checkable statements) and a Rhythm hint. When the event is held in Russian or English and that is not the language of the learner's topics, or they are mixed, ask which language to review the cards in and set `studyLang` (`ru` or `en`); without it cards come in the last language chosen. A new goal is `active`; a goal only being thought about is `draft`.
3. **Modules.** Each has an `id` (kebab-case), a `title`, a `phase`, an Outcome ("after it I can ..."), topics and exercises. A module that may not happen is `status: draft`. Exercises are things to do rather than recall - a case review, a code fragment, an oral defense - one line each, without a checkbox.
4. **Topics.** `search` each module's topics before naming them.
   - A topic that exists goes in by its exact path `<domain>/<topic>`, marked "have".
   - Any other goes in as a planned path with a title, marked "plan": reuse an existing domain, the slug kebab-case and English. This path is what `learn-capture` will create later, so choose it with care.
   - A topic may sit in several modules and goals; its files never change.
5. **Draft.** Show the whole plan in the format of [templates/draft.md](templates/draft.md). The learner adds, drops, renames and reorders; show only what changed after each edit. Keep going until they say it is right.
6. **Write.** `save_goal` with `dryRun: true`; fix `INPUT_INVALID` (by its `field`) and limit findings yourself and show any that need the learner. Then `save_goal` without `dryRun` and with a `requestId`. Module order is `order` (the file's `NN`); left out, a new module goes after every number taken, by a file or by another new module of the same call.
7. **Extend.** For a goal already there, send only what changes: passport fields given replace the old ones (`phases` replaces the whole list, `horizon: null` takes the horizon off, `studyLang: null` the study language); name only the modules that change; topics through `addTopics` and `removeTopics`, exercises through `addExercises` (appended). A topic captured under another path than the planned one is fixed with `removeTopics` plus `addTopics`. Show the change as a draft and confirm it the same way. Ticks are never touched here, and deleting a module or an exercise is an edit in VS Code.
8. **Focus.** Offer `focus: true` only when the learner wants this goal's new cards first. At most one goal is in focus: say in one line that the focus moves from the other goal. Only an `active` goal can take it (`GOAL_INACTIVE` otherwise); `focus: false` takes it off; on the goal in focus it also clears any other passport that asks for it, so no goal is left in focus. Setting a status other than `active` without `focus` in the input also takes the focus off this goal: say so before writing.
9. **Close** with one line: the goal, modules, topics "have" and "plan", and the next step from `goal_status`, such as the capture command `/learn-capture <domain>/<topic> goal=<slug> module=<id>` for a planned topic.

## Tool results

- `status: blocked` - nothing was written; fix what the findings name and call again.
- `status: dry-run` - the findings and the paths the write would create.
- `written` with empty `paths` - everything sent was already in the files.
- An error comes as `{ code, message, hint }`: act on the hint. `GOAL_NOT_FOUND` and `MODULE_NOT_FOUND` lead back to `goal_status`; `REQUEST_ID_REUSED` means a changed call needs a new `requestId`.

## Done when

- The learner confirmed the draft and `save_goal` returned `written`.
- Every topic is either an existing path or a planned one the learner saw.
- The one-line result with the next step is given.

## What not to do

- Do not call `save_goal` without `dryRun` before the learner confirmed the draft, and do not set the focus they did not ask for.
- Do not capture topics or write cards here: a planned topic is captured later with learn-capture.
- Do not invent a new path for a topic `search` found, and do not create a second goal for a plan already kept.
- Do not write goal files with Write or Edit while a tool exists for the change.
- Do not store progress, percentages or dates of study in the goal: only the plan and the exercise ticks live there.
