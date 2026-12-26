# Contributing

Thanks for helping. This project is **spec-driven**: intent is written down, reviewed, and checked before and alongside code. The rules apply equally to people and AI agents.

You do not have to write code to help. [Say what did not work](https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose), also when it is only the setup or a sentence that was unclear.

Bug reports are most useful with the lines of the diff that were missed or wrongly flagged.

## Prerequisites

- Node.js — version in [`.nvmrc`](./.nvmrc), the same major that GitHub runs JavaScript actions with
- pnpm via Corepack: `corepack enable`

## Quick start

```bash
pnpm install    # development tools only; the action itself has no dependencies
pnpm verify     # full local verification
```

There is no dev server and no build. The action runs from `src/`.

## Workflow

1. **Pick a tier.** See [SDD Guide §3](./docs/SDD_GUIDE.md): Tier 0 (typos, patch bumps), Tier 1 (behavior change), Tier 2 (architecture, security model, inputs and settings).
2. **Specify first (Tier 1–2).** Change the spec the work belongs to, or copy `docs/specs/_template/` to `docs/specs/NNNN-slug/`, and get it reviewed. Tier 2 also needs a plan and an ADR.
3. **Branch** from `main`: `feat/…`, `fix/…`, `docs/…`, `chore/…`. Never commit to `main`.
4. **Implement** in small commits with tests. Cite requirement IDs in test names.
5. **Verify** locally: `pnpm verify`.
6. **Open a PR** using the template. Title: `type: summary`. Explain what **and why**. Answer the [KU Cards](./.github/ku-cards.md): this repository runs its own gate.
7. **Review** against the [Review Checklist](./docs/REVIEW_CHECKLIST.md). Address comments with new commits; squash on merge.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `perf:`, `ci:`, `chore:`. Atomic, imperative, explains why when not obvious. AI-assisted commits keep the `Co-Authored-By` trailer your tool adds.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm lint` | ESLint, including the borders between layers, and Prettier |
| `pnpm format` | Write the formatting |
| `pnpm typecheck` | TypeScript, on the JavaScript in `src/` |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | The real entry point against a local stand-in for GitHub |
| `pnpm test:a11y` | Structure of the comment |
| `pnpm coverage` | All tests with coverage thresholds |
| `pnpm generate` | Write the sample comments, the templates and the README parts that repeat card text |
| `pnpm check` | Are those up to date, and are the vendored cards untouched? |
| `pnpm check:docs` | Governance: references, links, version |
| `pnpm verify` | All of the above |
| `pnpm run sync <tag>` | Vendor another version of the cards |

The authoritative list is `sdd.yaml` → `devex.commands`.

## Rules of this repository

- **No runtime dependencies and no build** ([ADR-0005](./docs/adr/0005-plain-javascript-no-dependencies.md)).
- **A detector change needs two tests:** one line that triggers it and one that looks similar and must not.
- **When in doubt, miss it.** Add the case to [Detection](./docs/DETECTION.md) under "Missed".
- **Text from a pull request goes through `src/domain/text.mjs`** before it is shown anywhere.
- **Card text comes from `vendor/ku-cards/cards.json`.** To change a question, go to [ku-cards](https://github.com/vicenteopaso/ku-cards).

## What CI enforces

`pr-template-check`, `test-coverage-check`, `sdd-check`, `audit-secrets`, `verify`, `test-e2e`, `test-a11y`, `test-github`, `codeql`, `known-unknowns`. Details in [AI Guardrails §8](./docs/AI_GUARDRAILS.md). Don't bypass hooks (`--no-verify`) or gates; fix the cause.

## Definition of done

- Acceptance criteria demonstrated, with evidence
- Tests added; `pnpm verify` passes
- Docs and `sdd.yaml` updated where behavior or config changed
- No secrets, no dead code, no unrelated changes

## Update the cards

```bash
pnpm run sync v0.2.0
pnpm generate
pnpm verify
```

## Security and conduct

- Report vulnerabilities privately: see [`SECURITY.md`](./SECURITY.md). Never open a public issue for one.
- Be respectful: [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).

## Licence of contributions

Code you contribute is published under [MIT](./LICENSE). The cards are not ([LICENSE-NOTES.md](./LICENSE-NOTES.md)).

## Working with AI agents

Point your agent at [`AGENTS.md`](./AGENTS.md). You are accountable for what it produces: read every line, run the checks, and verify claims before opening the PR.
