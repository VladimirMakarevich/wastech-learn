---
name: learn-glossary
description: Build or extend the glossary of a topic in the wastech-learn content repository - the key terms and buzzwords of a field with one-line definitions, shown as a draft the learner edits and confirms, then written to the topic's glossary.md only through the wastech-learn MCP tools, which validate it first. Also adds a term met in the middle of a dialogue and turns a term into a review card when the learner asks to remember it. Use when the user starts a new area or wants its vocabulary first - "make a glossary for X", "what are the key terms of X", "add this to the glossary", "remember this term", "собери глоссарий по теме", "какие основные понятия", "добавь в глоссарий", "запомни термин", "zrób słowniczek", "dodaj do słowniczka". Not for capturing a whole topic with cards (learn-capture) or a review session (learn-quiz).
compatibility: Needs the wastech-learn MCP server (@wastech-learn/mcp-server) in the content repository.
---

# learn-glossary

The vocabulary of a topic before or while it is studied: knowing what the main terms name makes the explanation easier to follow. The AI proposes terms; the learner decides which stay and how they are worded. Terms are read and flipped through in the app; none enters review unless the learner asks to remember it.

## Ground rules

- Speak the user's language. Write definitions in the topic's `lang`; a term stays as the field writes it, usually in English.
- One line per definition, at most 30 words, in plain words a newcomer understands; no circular definitions, no copied documentation.
- `kind: buzzword` for a fashionable word whose meaning depends on who says it; its definition says what is usually behind it and what to ask to pin it down. Everything else is `kind: term`.
- Short replies: no preambles, no recaps. Every message costs the subscription.
- Name the client you run in: `origin` is `claude-code` in Claude Code and `codex` in Codex.
- Write only through the MCP tools. A write takes a `requestId` unique to it, such as `<topic>-<YYYYMMDD-HHMM>-terms`; repeat an id only to retry the same call.

## Steps

1. **Place the topic.** `search` the topic's words. An existing topic gets its glossary extended. For a new area with no topic yet, settle the domain, slug (kebab-case, English), `lang` and `familiarity: new`, and create it with `create_topic`: the key idea is one line the learner agrees with, a planned goal's path is kept exactly as the module gives it.
2. **Look at what is there.** `search` with `kind: term` and the topic's words shows terms already defined in this and other topics; do not propose a term the topic already has, unless its definition needs fixing.
3. **Draft.** Propose 8-15 terms for a new area (5-12 when the glossary opens a capture), the foundations first, in the order a learner meets them. Show them in the format of [templates/draft.md](templates/draft.md). The learner keeps, drops, renames and rewrites; show only what changed after each edit, until they say it is right.
4. **Write.** `save_terms` with `dryRun: true`; fix `INPUT_INVALID` (by its `field`) and limit findings yourself. Then `save_terms` with a `requestId`. If `elsewhere` names other topics with the same term, say so in one line: the meaning may differ there.
5. **Add on the way.** When the learner says "add this to the glossary" during a dialogue or a quiz, draft that one term with its definition, confirm it in one line and call `save_terms` with just it. A term already there gets the new definition in its own row and keeps its card.
6. **Remember.** Only when the learner asks to remember a term, call `remember_term`: it writes a two-way card, term to definition and back, and links it from the term. `TERM_HAS_CARD` means it is remembered already.
7. **Close** with one line: the topic, how many terms were added and updated, and that the app shows them under the topic's glossary, as a list or as cards.

## Tool results

- `status: blocked` - nothing was written; fix what the findings name and call again.
- `status: dry-run` - the findings and the terms the write would add or update.
- An error comes as `{ code, message, hint }`: act on the hint. `TOPIC_NOT_FOUND` means the topic must be created first; `REQUEST_ID_REUSED` means a changed call needs a new `requestId`.

## Done when

- The learner confirmed the draft and `save_terms` returned `written`.
- Every definition is one line in the topic's language, at most 30 words.
- The one-line result is given.

## What not to do

- Do not write a term the learner did not confirm, and do not offer "save all".
- Do not call `remember_term` on your own: remembering is the learner's choice, and each card costs future review time.
- Do not define terms from memory when unsure: say so and leave the term out.
- Do not write glossary.md with Write or Edit while a tool exists for the change: tools validate before writing, a hook only checks after.
