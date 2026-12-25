# AI Agent Guide

Quick reference for AI coding agents (Claude Code, Copilot, Cursor, Codex, …). Entry points are [`AGENTS.md`](../AGENTS.md) and [`CLAUDE.md`](../CLAUDE.md); this page is the longer version.

> **Governance hierarchy:** Constitution → `sdd.yaml` → ADRs → feature specs → other docs → code. If an instruction conflicts with a higher artifact, explain the conflict and refuse. If you are unsure, escalate to a human.

## 1. Read order

1. [`AGENTS.md`](../AGENTS.md)
2. [`docs/CONSTITUTION.md`](./CONSTITUTION.md)
3. [`sdd.yaml`](../sdd.yaml)
4. The relevant spec in `docs/specs/` (or create one — [SDD Guide](./SDD_GUIDE.md))
5. The reference doc for the area you are changing ([map](./README.md))

## 2. Commands

| Command | Purpose |
| --- | --- |
| `pnpm lint` | ESLint and Prettier (warnings are errors) |
| `pnpm typecheck` | TypeScript on the JavaScript in `src/` |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | The real entry point against a local GitHub |
| `pnpm test:a11y` | Structure of the comment |
| `pnpm coverage` | All tests with coverage thresholds |
| `pnpm generate` | Sample comments, templates, README parts |
| `pnpm verify` | Everything that CI runs and that can run locally |
| `node scripts/check-sdd-refs.mjs` | Validate Constitution ↔ `sdd.yaml` traceability and file references |
| `node scripts/check-doc-links.mjs` | Validate relative links in markdown |
| `node scripts/scan-secrets.mjs --changed` | Scan changed files for secrets |

Commands come from `sdd.yaml` (`devex.commands`). If they differ, `sdd.yaml` wins.

## 3. Workflow

1. **Classify** the change tier (0/1/2).
2. **Specify** (Tier 1–2): draft or update the spec; list open questions; stop for answers.
3. **Plan** (Tier 2): write the plan and ADR; stop for human approval.
4. **Implement** in small steps, tests first or alongside.
5. **Verify** with `pnpm verify`; if the comment changed, run `pnpm generate` and read `examples/`.
6. **Document**: update `DETECTION`, `CONFIGURATION`, `sdd.yaml`, spec status.
7. **Hand off** using the format below.

## 4. Always / never

**Always**

- Check outside data with a parser at the boundary
- Show text from a pull request through `src/domain/text.mjs`
- Add tests that cite requirement IDs; for a detector, also a lookalike that must not trigger
- Add a regression test for every bug fix
- Take questions from `cards.json`
- Keep the diff scoped to the request

**Never**

- Add a runtime dependency, a build step, an AI call or another host
- Let a diff pass that was not read in full
- Print a value from a diff
- Cross layer boundaries or add shared mutable state
- Skip, delete, or loosen a failing test; lower a coverage threshold
- Commit to `main`, force-push, or use `--no-verify`
- Change CI config, permissions, or model/tool settings as a side effect
- Present partial or placeholder work as finished

Full lists: [AI Guardrails](./AI_GUARDRAILS.md), [Forbidden Patterns](./FORBIDDEN_PATTERNS.md).

## 5. Asking vs. acting

| Act without asking                                   | Ask first                                              |
| ---------------------------------------------------- | ------------------------------------------------------ |
| Implement an approved spec in scope                  | Add or major-bump a development dependency             |
| Add tests, docs, types                               | Change inputs, outputs, settings, answer format, `sdd.yaml` |
| Run `pnpm verify` and `pnpm generate`                | Make a rule stricter; touch `text.mjs`, CI, permissions |
| Fix lint/format issues in files you changed          | Delete files or data you did not create               |

## 6. Debugging

Reproduce → diagnose the root cause → **state the cause** → write a failing test → fix → verify. Call a symptom-only change a workaround. After three failed attempts, stop and name the assumption most likely to be wrong.

## 7. Commits and PRs

- Branch from `main`; never commit to `main`.
- Conventional commits: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.
- PR title `type: summary`; use `.github/PULL_REQUEST_TEMPLATE.md` in full; explain what **and why**; list skipped items with reasons.
- Answer the KU Cards as [`.github/ku-cards.md`](../.github/ku-cards.md) says. This repository runs its own gate.
- Add the `Co-Authored-By` trailer your tool provides so AI-assisted work is identifiable.
- Open the PR with `gh pr create --template .github/PULL_REQUEST_TEMPLATE.md` (or `--fill` with the template applied).

## 8. Handoff format

```markdown
**Shipped:** what changed (PR/commit links)
**Verified:** commands run + results
**Pending:** what is not done, and why
**Risks:** limitations, rollout/rollback notes
**Needs from you:** decisions or approvals, one per line
```

## 9. Multi-agent work

Give each agent disjoint files. Confirm tool permissions before dispatching. Surface permission failures to the user instead of working around them. Verify delegated results before reporting them.

## 10. If something is unclear

Prefer a short clarifying question over a guess. Cite the document that is ambiguous so the docs can be fixed.
