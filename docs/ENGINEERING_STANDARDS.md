# Engineering Standards

The quality bar for this repository. Where `sdd.yaml` is the machine-readable contract, this document explains the intent behind it.

**Keywords.** MUST / MUST NOT are requirements. SHOULD is the default — deviate only with a stated reason. MAY is optional.

If a standard here conflicts with the Constitution or `sdd.yaml`, those win.

## 1. Documentation-first and SDD

- Behavior, architecture, and cross-cutting changes MUST be specified before or with the code ([SDD Guide](./SDD_GUIDE.md)).
- Docs MUST be updated in the same PR as the behavior they describe.
- The Definition of Done includes: acceptance criteria demonstrated, docs and `sdd.yaml` aligned, templates (issue/PR) respected.
- Standards describe outcomes and principles. Tools may change; update `sdd.yaml` when they do.

## 2. Architecture

- Layers and import rules in `sdd.yaml` MUST be enforced by lint, not just convention.
- Domain logic MUST be pure: no I/O, no clock, no randomness. The comment MUST NOT do I/O.
- Configuration and content have one source of truth each. No copies.
- Prefer composition over inheritance, small modules over large ones, and boring technology over novel.
- A new layer, framework, or cross-cutting mechanism MUST have an ADR.

## 3. Code quality

- TypeScript checks the JavaScript in `src/` in strict mode. `any` needs an in-line justification.
- Formatting is automated (Prettier). Lint warnings are errors in CI.
- Imports are sorted (lint) and never circular (a unit test checks this).
- No dead code, no commented-out blocks, no unused exports or dependencies.
- Functions do one thing. Names describe behavior. Comments explain why.
- Prefer `async/await`. Handle every promise.
- Errors MUST NOT be swallowed. See [Error Handling](./ERROR_HANDLING.md).

## 4. The comment

- One place builds it, `src/ui/comment.mjs`. Its [doc](./components/pull-request-comment.md) is updated when it changes.
- Words, order and amount follow the [Design System](./DESIGN_SYSTEM.md).

## 5. Accessibility

- WCAG 2.1 AA is the floor (CONSTITUTION-12), for the parts that we control. Details in [Accessibility](./ACCESSIBILITY.md).
- Automated: `pnpm test:a11y`. Manual: read a changed comment without pictures.

## 6. Security

- Check all input at the boundary; make text safe before showing it; never trust a pull request.
- The token lives in one module and goes to one host.
- No new permission, host or process without an ADR.
- Development tools are audited in CI; high/critical findings block merge unless documented in [Security Practices](./SECURITY_POLICY.md).
- Least privilege for CI (`permissions:` per workflow).

## 7. Testing

Strategy and templates are in [Testing](./TESTING.md). In short:

- Behavior changes ship with tests; bug fixes ship with a regression test (CONSTITUTION-13).
- Coverage thresholds in `sdd.yaml` are enforced in CI and MUST NOT be lowered to merge.
- Many fast unit tests, end-to-end tests for each way a run can end, and a few accessibility checks.
- Tests MUST be deterministic: no fixed sleeps, no real network, no randomness.

## 8. Performance

- A run should take seconds. Requests are the slow part, so there are few.
- Rules stay quick on hostile lines (REQ-0001-08, REQ-0002-10).
- Budgets are in `sdd.yaml` (`performance.budgets`).

## 9. SEO and discoverability

Not applicable. See the [SEO Guide](./SEO_GUIDE.md).

## 10. Observability

- Everything a run has to say is in the comment, the annotations, the outputs and the job summary. See [Observability](./OBSERVABILITY.md).
- Only `src/infra/runner.mjs` prints. No `console.*` in `src/`.

## 11. CI/CD and reliability

- Required checks are listed in `sdd.yaml` and mirrored in branch protection.
- There is no build. The files at a tag are what runs.
- Releases are tags that never move. Manual steps are documented in [Deployment](./DEPLOYMENT.md).
- Going back is one line in the workflow of the user.
- GitHub Actions use least-privilege `permissions`, pinned versions, and `concurrency` to cancel superseded runs.

## 12. Dependencies and supply chain

- No runtime dependencies (CONSTITUTION-22). Add a development dependency only when it removes more complexity than it adds. Justify it in the PR: need, alternatives, maintenance, license.
- Lockfile is committed; CI installs with `--frozen-lockfile`.
- Automated update PRs (Dependabot or equivalent) are grouped and reviewed.
- Pin third-party GitHub Actions to a full commit SHA for sensitive workflows, with a version comment.

## 13. Version control

- `main` is always deployable. Work happens on short-lived feature branches and lands via PR (CONSTITUTION-18).
- Commits are atomic and follow Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `perf:`, `ci:`.
- PR titles use the same `type: summary` format. The description says what **and why**, and lists skipped checklist items with reasons.
- Never commit secrets or local env files. Never force-push to protected branches.
- AI-assisted commits carry a `Co-Authored-By` trailer so provenance is visible in history.

## 14. Developer experience

- One command to set up (`pnpm install`) and one to verify (`pnpm verify`). They mirror CI.
- The pre-commit hook runs the secret scan only.
- Nothing to configure: no variables, no services, no accounts.
- Keep README setup and run instructions accurate to the real tooling; stale onboarding docs are a recurring failure mode.

## 15. Privacy and compliance

- The gate collects nothing and stores nothing. It repeats what the author wrote in the same pull request.
- Two licences: the code is MIT, the cards are not. [LICENSE-NOTES](../LICENSE-NOTES.md) says which file falls under which.

## 16. Documentation set

Keep this set current; it is the project's memory.

| Document                          | Purpose                                         |
| --------------------------------- | ----------------------------------------------- |
| `README.md`                       | What it is, how to run it, where to read more   |
| `CONTRIBUTING.md`                 | Workflow, commands, expectations                |
| `docs/CONSTITUTION.md`, `sdd.yaml` | Invariants and the machine-readable system spec |
| `docs/ARCHITECTURE.md`            | Shape of the system and where things go         |
| `docs/adr/`, `docs/specs/`        | Decisions and feature intent                    |
| `docs/DETECTION.md`               | What is detected, missed, and wrongly flagged   |
| `docs/*.md` reference docs        | Testing, security, errors, config, deploy, etc. |
| `CHANGELOG.md`                    | What changed, by release                        |
