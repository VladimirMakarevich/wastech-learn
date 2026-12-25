---
name: learn-translate
description: Give a topic already captured in the wastech-learn content repository its second language - Russian for an English topic, English for a Russian one - its title, key idea, summary and cards, shown in parts for the learner to correct and written only after they confirm, through the wastech-learn MCP tools. Review dates and history stay as they are. Use when the user wants a topic or its cards in the other language - "translate angular/signals into English", "add Russian to this topic", "what is not translated yet", "переведи тему на английский", "добавь второй язык", "что ещё не переведено", "przetłumacz temat". Not for capturing a new topic (learn-capture writes both languages itself), a glossary, a goal or a language-learning topic under lang-*.
compatibility: Needs the wastech-learn MCP server (@wastech-learn/mcp-server) and the wastech-learn CLI in the content repository.
---

# learn-translate

The same knowledge in two languages: one card, one id, one progress. The chat translates, the learner checks, and nothing in the primary language changes.

## Ground rules

- Speak the user's language. The second language of a topic is fixed: `en` for a `ru` topic, `ru` for an `en` one.
- Keep the meaning exactly. If the primary text is wrong or unclear, say so and stop at that card: fixing it is `update_card`, not a translation.
- Write each language natively, not word for word. Terms of the craft stay in English in both: backpressure, change detection, `await`.
- Show a part, wait for the learner's corrections, write that part. Never write a part they have not confirmed.
- Short replies: no preambles, no recaps. Every message costs the subscription.
- Write only through the MCP tools. Every write takes a `requestId` unique to it, such as `<topic>-<YYYYMMDD-HHMM>-en-1`; repeat an id only to retry the same call.

## Steps

1. **See what is missing.** Run `npx wastech-learn check --content .`: its last block lists, per topic, `key idea`, `summary` and the ids of active cards without a second language. An empty block means there is nothing to translate. With no topic named, show the list with counts and ask which one to start with.
2. **Read** the topic's `index.md`, `summary.md` and the listed cards. Read them once; do not paste them into the chat.
3. **Title, key idea, summary.** Show the translation as one part, or two when the summary is long.
   - The sections are those of the summary template, without `Open questions`: they are the learner's own notes and stay in the primary language. Leave out a section that is empty in the primary summary.
   - Links, anchors, code and diagram files stay as they are; comments in code and the alt text of an image are translated.
   - Materials, the glossary and the pretest have no second language.
4. **Cards**, 5-8 at a time, in the format of [templates/pairs.md](templates/pairs.md). Each second text has every part the primary one has:
   - the context prefix in brackets, the question and the answer;
   - in a cloze card, the same gap numbers around the same facts;
   - a rubric with the same number of points in the same order and `(!)` on the same ones;
   - the explanation. The title and the sources are shared: do not translate them.
   - The limits are the same for each text: question ≤25 words (scenario ≤60), answer ≤12 words for basic and cloze, ≤40 words and ≤3 points for why and compare.
5. **Check and write.** `save_translation` with `dryRun: true`; fix limit findings yourself and show the learner any wording that changed because of them. After they confirm, the same call without `dryRun` and with a `requestId`: at most 20 cards a call. A new second summary needs `title`.
6. **Go on or stop.** One line: how many cards are done and how many are left. Stopping is fine at any point, the list keeps the rest.
7. **Close.** Run `check` again and say in one line what the topic still has in one language only, if anything.

## Tool results

- `status: blocked` - nothing was written; fix what the findings name and call again.
- `INPUT_INVALID` with field `lang` - that is the topic's own language, or the topic has no pair. With a field like `cards[2].rubric` - that card's text lacks the part.
- `CARD_NOT_FOUND` - the card belongs to another topic.
- Another error comes as `{ code, message, hint }`: act on the hint. `REQUEST_ID_REUSED` means a changed call needs a new `requestId`.

## Done when

- Everything written was confirmed by the learner.
- `wastech-learn check` reports 0 errors, and its list no longer names the parts that were done.

## What not to do

- Do not translate everything in one go, and do not offer "save all" unseen.
- Do not change a primary text, a card's id, status or sources here.
- Do not mark a translation as a change of meaning, and do not create new cards.
- Do not translate topics under `lang-*`: there the language is what is being learned.
- Do not write content files with Write or Edit while a tool exists for the change.
