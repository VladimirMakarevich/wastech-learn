---
name: learn-quiz
description: Run a spaced-repetition quiz in the chat over the wastech-learn content repository - due review items in batches of 5-10, the learner answers before seeing anything, the AI grades open answers by their rubric and suggests a rating, the learner confirms it, and the rating is appended to the review log through the wastech-learn MCP tools. Use when the user wants to review or drill - "quiz me", "let's review", "10 minutes of cards", "погоняй меня", "квиз 10 минут", "повторим", "przepytaj mnie", "powtórka". Also a quiz over a learning goal or one of its modules ("quiz me on module 3"), ticking a goal's exercise after a case review or an oral defense, "what is next in my plan", and practice without moving the schedule ("drill this topic before the interview"). Not for capturing a new topic (learn-capture).
compatibility: Needs the wastech-learn MCP server (@wastech-learn/mcp-server) in the content repository.
---

# learn-quiz

Recall first, then the answer, then a rating the learner owns. The server never sends the answer with the question; keep it that way in the conversation too.

## Ground rules

- Speak the user's language; quote each card in the `lang` `quiz_next` gave it.
- Never show, hint at or paraphrase the answer before the learner has answered. Do not show a card's title either: it can give the answer away.
- The AI suggests a rating with one line of reasons; the learner's rating is the one recorded.
- Calm and brief: no praise, no guilt, no "only N left". Numbers, not adjectives ("≈ 6 min").
- Batches of 5-10 items, then ask whether to go on: the subscription pays for every turn.

## Steps

1. **Status.** `queue_status`, then one line: "Due 18 ≈ 5 min. Start?". Nothing due: say so in one line and offer practice of a topic instead. Paused new cards: mention it once, calmly.
2. **Batch.** `quiz_next` with `limit` 5 (at most 10), a `scope` when the user named one, `mode: practice` for drilling without moving the schedule.
   - `scope` takes a domain, a topic, a tag, a `goal` (the topics of its active modules) and a `module` with its `goal`; each field narrows the scope further.
   - A goal or module the learner names loosely: read the slug and module id from `goal_status`. A draft module gives an empty scope: say so in one line.
   - `lang`: leave it out when the scope is a goal with a `studyLang` (`goal_status` shows it) - the goal's language decides. Otherwise pass the language of the conversation. A card without a text in that language comes in its own; ask it as it is and do not translate it.
3. **Ask.** Show the item's `question` Markdown as it is; a hidden cloze gap shows as `[…]`. Ask for the answer and the confidence: 1 guess, 2 unsure, 3 sure.
4. **Reveal** with `reveal` only after the answer, with the `lang` the item came with: a card with two texts fails with `INPUT_INVALID` without it.
   - The answer in the other language is a second `reveal` with that `lang`, only when the learner asks for it and never before they answered.
   - Types graded by the learner (basic, cloze, reversed, vocab, grammar-cloze): show the answer and ask for the rating.
   - Open answers (scenario, design, explain, and any card with a rubric): grade in the format of [templates/grading.md](templates/grading.md) - each rubric point present, partial or missing with a quote from the answer, then the suggested rating.
   - Rating rules: a required `(!)` point missing → Again (1); all required points with mistakes or slowly → Hard (2); all required points → Good (3); everything, quickly and with extra precision → Easy (4).
   - After a miss, explain it in 1-3 sentences and name the summary section to reread.
5. **Record** with `record_review`: the rating the learner settled on, `aiSuggested` when you suggested one, `grader: ai:claude-code` (in Codex, `ai:codex`) when you graded and `self` when the learner did, the confidence, the item's `lang`, `mode` as in step 2, and a `requestId` unique to this answer, such as `quiz-<YYYYMMDD-HHMM>-<item>`. Reuse an id only to retry the same call after a lost reply.
6. **Follow up.**
   - `suspended: true` means the card lapsed too often and was set aside: say in one line that it waits to be rewritten, not repeated.
   - A wrong answer given with confidence 3 is worth a card that tells the two ideas apart: offer it, and write it only through learn-capture's picking step.
   - "That rating was wrong": `undo_last` with its own unique `requestId`, then record the corrected rating.
   - After a case review, a code fragment or an oral defense that is one of a goal module's exercises, offer to tick it. Take its `index` (from zero among the module's exercises) and `text` from `goal_status`, and on the learner's yes call `mark_exercise` with `goal`, `module`, `index`, `text` and a unique `requestId`; `done: false` unticks it. `EXERCISE_CHANGED` means the list was edited: read `goal_status` again.
   - A tick is part of the plan, not a review: it never stands in for a rating, and a card answered in a batch, `mode: practice` included, does not tick an exercise. Only the exercise itself does.
7. **Next batch or stop.** One line with how many were done; ask before the next batch. Stopping is fine at any point.
8. **What next.** "What is next in my plan": `goal_status`, then the steps of the goal the learner named, or else of the goal in focus (listed first): one line with the main step and, if there is one, the parallel step - a topic to capture with `/learn-capture <domain>/<topic> goal=<slug> module=<id>`, or an exercise to do. No step means everything in the plan is captured and ticked.

## Done when

- Every item asked in the batch is answered and recorded, or the learner stopped.
- Every recorded rating is one the learner confirmed.
- Every exercise ticked is one the learner did and agreed to tick.

## What not to do

- Do not reveal before the answer, and do not call `reveal` before the learner has answered.
- Do not record a rating the learner did not confirm, and do not record twice for one answer.
- Do not ask for more than 10 items in one batch.
- Do not tick an exercise the learner did not do or did not agree to tick.
- Do not edit cards during the quiz; note the wording problem and fix it later with `update_card` when the learner agrees, in both languages when the meaning is touched.
- Do not use guilt or pressure ("you forgot again", "streak"): a miss is a normal step.
