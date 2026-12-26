# AGENTS.md — ku-cards-gate

Entry point for AI coding agents (Claude Code, Codex, Cursor, Copilot, and others). Humans: see [`README.md`](./README.md) and [`CONTRIBUTING.md`](./CONTRIBUTING.md).

This is a GitHub Action, and a command for other pipelines, that runs from source, in plain JavaScript, with no runtime dependencies. It reads a pull request, asks the KU Cards that apply, and shows the answers to the reviewer.

## Authority

In case of conflict, higher wins: **Constitution → `sdd.yaml` → ADRs → feature specs → other docs → code.**
If a request conflicts with the Constitution, explain the conflict and refuse. If unsure, ask a human.

## Read first

1. [`docs/CONSTITUTION.md`](./docs/CONSTITUTION.md) — invariants
2. [`sdd.yaml`](./sdd.yaml) — layers, gates, commands, autonomy tiers
3. The spec for your task in [`docs/specs/`](./docs/specs/README.md) — or write one ([`docs/SDD_GUIDE.md`](./docs/SDD_GUIDE.md))
4. [`docs/AI_AGENT_GUIDE.md`](./docs/AI_AGENT_GUIDE.md) and [`docs/AI_GUARDRAILS.md`](./docs/AI_GUARDRAILS.md)
5. [`docs/DETECTION.md`](./docs/DETECTION.md) if you touch a detector, and the reference doc for any other area — [`docs/README.md`](./docs/README.md)

## Workflow

Classify the change tier → specify (Tier 1–2) → plan + ADR (Tier 2, wait for approval) → implement with tests → `pnpm verify` → update docs/`sdd.yaml` → hand off with evidence.

## Commands

```bash
pnpm install        # development tools only
pnpm test           # unit tests
pnpm test:e2e       # the real entry point against a local GitHub
pnpm generate       # sample comments, templates and README parts
pnpm verify         # lint, types, all tests with coverage, generated files, governance checks
```

## Non-negotiables

- No runtime dependencies, no build step, no AI calls, no host but the GitHub API.
- Never report a pass when the diff could not be read.
- Text from a pull request goes through `src/domain/text.mjs` before it is shown or printed.
- Never weaken a security control, quality gate, or test to make a change pass.
- Never commit secrets or push to `main`. Work on a branch; open a PR.
- Respect the layers: rules in `domain`, wording in `ui`, I/O in `infra`, order in `app`.
- Behavior changes ship with tests that cite a requirement; bug fixes ship with a regression test.
- A detector change needs one test that triggers it and one lookalike that must not. When in doubt, miss it.
- Questions come from `vendor/ku-cards/cards.json`. Never retype them, and never edit that file.
- Keep diffs scoped. Propose unrelated improvements separately.
- Reproduce and state the root cause before fixing a bug.
- Don't present partial or placeholder work as finished; hand off with evidence.

## Pull requests

Before you write or change a pull request description, open [`.github/ku-cards.md`](./.github/ku-cards.md) and follow it.

## Ask before

Adding a development dependency · changing inputs, outputs, settings, the answer format or `sdd.yaml` · making a rule stricter · touching CI config or permissions · deleting things you didn't create.

## Handoff format

**Shipped** · **Verified** (commands and results) · **Pending** · **Risks** · **Needs from you**
