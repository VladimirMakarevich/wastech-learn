# Development rules for `wastech-learn`

These are the **main rules** for working in this repository - the framework half of a personal spaced-repetition learning system (chat → cards, summaries, visuals → FSRS review). Read the ones marked **always** before starting work, and the others when a change touches what their Applies column names; for the details they point into [`docs/`](../docs/README.md), which is written in Russian.

## Code rules (HOW)

| Rule | Applies | About |
| --- | --- | --- |
| [architecture.md](architecture.md) | always | Headless core, packages and their dependency rules, the data invariants (cards, review log, determinism), AI only in chats |
| [coding-style.md](coding-style.md) | always | Strict TypeScript, validation at boundaries, pure and deterministic core, errors, i18n, comments, dependencies |
| [refactoring.md](refactoring.md) | always | Local refactoring inside the blast radius, behavior preservation, test gate, a separate `refactor:` commit |
| [git-workflow.md](git-workflow.md) | always, for the DoD; its other sections when a change touches what they name | Conventional Commits, branches, scoped staging, no agent attribution, two repositories, generated files, DoD |
| [security.md](security.md) | when a change touches the server, MCP, rendering, dependencies or secrets | No API keys, private content, local-only server, MCP confinement, sanitized HTML, supply chain |
| [testing.md](testing.md) | when a change adds or changes logic | Vitest tiers, golden content, replay determinism, property tests, MCP contract tests |

## Product and text rules (WHAT and HOW IT SOUNDS)

| Rule | Applies | About |
| --- | --- | --- |
| [values-and-philosophy.md](values-and-philosophy.md) | when a change writes user-facing text or shapes a product decision | What the product believes in: recall before reading, the human decides, no guilt, private and local-first |
| [tone-of-voice.md](tone-of-voice.md) | when a change writes user-facing text: UI in ru/en/pl, the tutor's prompts, CLI and MCP messages | UI copy in ru/en/pl, the AI tutor's voice, CLI and MCP messages |
| [documentation.md](documentation.md) | when a change alters behavior, a decision, a pattern, an FR status or a spec | Docs in Russian, ID scheme and traceability, ADR process, size budgets, specs under `docs/tasks/` |

## Source priority

- **`docs/`** holds the requirements and decisions: goals, journeys, learning principles (LP-xx), FR/NFR, ADRs. It says **what** and **why**.
- **`.rules/`** and [`AGENTS.md`](../AGENTS.md) turn those decisions into day-to-day constraints. They say **how**.
- **Specs** for planned work live under `docs/tasks/<slug>/` (the `spec-task` skill writes them).
- **On a conflict**, an accepted ADR wins and the rule is fixed in the same change. For anything no ADR covers, `.rules/` wins and the stale `docs/` page is fixed in the same change.

## Key project facts

- **Phase:** documentation (phase 0), milestone M1 (content repository with a golden sample) and milestone M2 (the packages `core`, `srs`, `content-fs`, `cli`) are done; M3 - capture through MCP and skills - is in progress: the MCP server, the hook and the skills are in; the acceptance on real topics on a local build remains, publishing to npm comes after. M4 - the app on the local server, with the `session` package - is built; its acceptance on real content is the owner's ([roadmap](../docs/roadmap.md)).
- **Two repositories:** this public framework repo (MIT) and the private `wastech-learn-content` (topics, cards, review logs) next to it. Personal content never lands here.
- **Runtime:** Node ≥ 24.17 (`.nvmrc`), npm workspaces under `packages/*`, ESM only, TypeScript 6.0 pinned (typescript-eslint does not support 7 yet).
- **UI stack:** desktop-first Angular + CDK, the Evening Glass look from [DESIGN.md](../DESIGN.md), local only - no Capacitor or cloud ([ADR-0006](../docs/adr/0006-headless-core-angular-ui.md), [ADR-0016](../docs/adr/0016-local-only.md)). The app lives in `packages/app` since M4; the [prototype](../prototypes/desktop-ui/README.md) stays the reference for layout and flows and is not changed.
- **Commands:** `npm run lint` = `lint:code` (ESLint, Stylelint, Prettier check, `tsc -b`) + `lint:docs` (wastech-mdlint); `npm test` runs Vitest over `packages/*/test`; `npm run test:e2e` runs the Playwright scenarios after `npm run build`, and `wastech-learn serve --content <dir>` opens the app. `npm run fix` runs every autofixer (ESLint, Stylelint, Prettier, wastech-mdlint) even when one leaves findings. CI runs both halves on every push to `main` and every pull request.
- **Every script in `package.json` works.** A dead script or an unused dependency reads as an approved pattern; delete it instead of leaving it.

## Installed skills

`implement`, `assess-refactor`, `spec-task`, `interview`, `interview-to-spec`, `handoff`, `park`, `init-rules`, `visualize` and `mermaid-visualize` come from `VladimirMakarevich/wastech-skills` (pinned in `skills-lock.json`). They are vendored: never edit them here - change them in wastech-skills and run `npx skills update`; what this repository needs from them goes into these rules. `implement` checks for a refactor first only when asked: `--refactor` or `--refactor=<what to check>`. `park` keeps its backlog in `docs/backlog/`; its WIP commits follow the exception in [git-workflow.md](git-workflow.md).
