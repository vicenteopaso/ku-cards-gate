# AI Guardrails

The constraints, operating protocol, and quality gates for AI-assisted development in this repository. They apply equally to Claude Code, Copilot, Cursor, and any other agent, and to humans using their output.

> **Supremacy:** AI-generated changes MUST comply with `docs/CONSTITUTION.md` and `sdd.yaml`. If a request conflicts with them, explain the conflict and refuse.

## 1. Principles

1. **AI accelerates; humans decide.** Agents propose and implement within documented boundaries. Changes to architecture, security, permissions, inputs, settings and the answer format need explicit human approval (CONSTITUTION-17).
2. **Spec first.** Agents read the relevant spec before coding and update it when reality diverges (CONSTITUTION-02).
3. **Gates are not negotiable.** An agent never disables a check, weakens a test, or lowers a threshold to get green (CONSTITUTION-13, -14).
4. **Evidence over assertion.** "Should work" is not done. Done means `pnpm verify` and — for the comment — the generated samples read against the spec.
5. **Small, reversible steps.** Prefer many reviewable diffs over one sweeping change.

## 2. Agent operating protocol

### 2.1 Load context, in this order

1. `AGENTS.md` (or `CLAUDE.md`) — entry point and commands
2. `docs/CONSTITUTION.md`
3. `sdd.yaml`
4. The feature spec in `docs/specs/` for the work at hand
5. Reference docs relevant to the area (`DETECTION`, `ARCHITECTURE`, `TESTING`, `ERROR_HANDLING`, `SECURITY_POLICY`, …)

### 2.2 Plan before code

State, briefly: the goal, the change tier (see `docs/SDD_GUIDE.md`), the files you expect to touch, the tests you will add, and anything you will need approval for. For Tier 2 work, stop for human review of the plan before implementing.

### 2.3 Stay in scope

- Keep diffs limited to the request. Do not refactor, reformat, or "improve" unrelated code in the same change.
- Flag opportunistic improvements as a separate suggestion or issue.
- Do not change model or tool selection, CI configuration, or permission scopes as a side effect of another task. Those are explicit, separately requested changes.
- Prefer existing patterns and files over new abstractions. Justify every new dependency.

### 2.4 Debug before you fix

1. Reproduce the failure.
2. Diagnose the true root cause. Verify external constraints directly (API limits, quotas, env schemas, auth scopes) instead of guessing from symptoms.
3. State the diagnosed cause **before** writing the fix. If you cannot confirm it, say so.
4. Add a regression test that fails without the fix.
5. A fix that only treats a symptom (retry around a hard quota, a wider `catch`) is a workaround. Label it as one.

If three attempts in a row have not fixed it, stop iterating. Name the assumption most likely to be wrong and ask one diagnostic question.

### 2.5 Definition of done

A task is complete only when all of these hold, with evidence:

- [ ] Acceptance criteria in the spec are demonstrated
- [ ] Tests added or updated, with a lookalike that must not trigger for each changed detector; `pnpm verify` passes locally
- [ ] For the comment: `pnpm generate` run, and `examples/passing.md` and `examples/blocked.md` read against the spec
- [ ] `DETECTION`, `CONFIGURATION`, `sdd.yaml` updated where behavior or config changed
- [ ] The KU Cards answered in a comment on the pull request, truthfully, and signed
- [ ] No placeholder or partial work presented as finished. WIP is labelled WIP, with what is missing named

### 2.6 Handoff format

End every task with:

```markdown
**Shipped:** what changed, with PR/commit links
**Verified:** commands run and results
**Pending:** what is not done, and why
**Risks:** known limitations, rollout or rollback notes
**Needs from you:** decisions or approvals, one per line
```

## 3. Autonomy tiers

Mirrors `ai-governance.autonomy` in `sdd.yaml`.

| Tier      | Agent may…                                                                                                                  |
| --------- | --------------------------------------------------------------------------------------------------------------------------- |
| Autonomous | Implement an approved spec within scope; add tests, docs, types; run lint, typecheck, tests, builds                       |
| Ask first | Add or major-bump a development dependency; change inputs, outputs, settings, the answer format, or `sdd.yaml`; make a rule stricter; touch CI config, permission scopes, or `src/domain/text.mjs`; delete anything outside its own changes |
| Never     | Add a runtime dependency; weaken a security control, gate, or test; commit secrets; push to `main`; present partial work as finished |

## 4. Hard constraints

### Security (CONSTITUTION-08 to -11, -19, -20)

Agents must never: let an unread diff pass; show or print text from a pull request without `src/domain/text.mjs`; add a host, a permission, a process or a checkout; print a value from a diff; hard-code secrets; skip the checks on outside data.

Agents must always: check input at the boundary, keep the token in `src/infra/`, and describe unexpected errors in the log only.

### Accessibility (CONSTITUTION-12)

Headings in order, a text for each picture, a name for each link, and a comment that says the same without pictures.

### Architecture (CONSTITUTION-04 to -07)

Respect the layer contract in `sdd.yaml`. Rules in the domain layer, words in the ui layer, I/O in the infra layer. No module state that changes between calls.

### Honesty (CONSTITUTION-21)

Never word a message, a comment or a document as if the gate knew that an answer is true.

### Testing (CONSTITUTION-13)

New behavior gets tests; bug fixes get a regression test; tests assert observable behavior, not internals. Never skip or delete a failing test to unblock a merge — fix it, or document why it is deferred with a tracking issue. Do not pad coverage with assertion-free tests.

## 5. Lint-enforced guardrails

Machine enforcement beats reminders. These are configured in [`eslint.config.mjs`](../eslint.config.mjs) and `tsconfig.json`.

| Category | Rule | Why |
| --- | --- | --- |
| Architecture | `no-restricted-imports` for each layer | Enforce CONSTITUTION-04 |
| Environment | `no-restricted-globals` for `process`, except in `src/infra/runner.mjs` | Enforce CONSTITUTION-05 |
| Type safety | TypeScript `strict` on JavaScript | No silent loss of type information |
| Async safety | `@typescript-eslint/no-floating-promises`, `no-misused-promises`, `await-thenable` | Unhandled rejections hide failures |
| Logging | `no-console` in `src/` | Everything printed is escaped in one place |
| Security | `eslint-plugin-security` (bidi characters, child processes, eval), `no-eval`, `no-implied-eval`, `no-new-func` | Injection |
| Imports | `eslint-plugin-simple-import-sort`; a unit test for cycles | Deterministic diffs, no cycles |

### Exceptions

Exceptions are rare and always justified in-line. Valid reasons: an untyped third-party library, test utilities, profiled performance-critical code, or a temporary migration with an issue number.

```js
// ❌ No justification
// eslint-disable-next-line no-restricted-imports
import { createApi } from "../infra/github.mjs";

// ✅ Rule, reason, and tracking
// eslint-disable-next-line no-restricted-imports -- moved in the next step of the refactoring, see #123
import { createApi } from "../infra/github.mjs";
```

Template: `// eslint-disable-next-line <rule> -- <reason>: <what you tried>. <issue link>`

### Scoped overrides

- `src/infra/runner.mjs` may read `process`.
- Scripts and tests may use `console` and start processes with fixed commands.

## 6. Runtime checks

Types vanish at runtime. Two kinds of checks cover what the compiler cannot:

- **Outside data** goes through `parseEvent`, `parseListedFiles` or `parseConfig`. They return only what the gate uses and throw a message that names the problem.
- **What must be complete** is counted: lines in a patch, files in a pull request.

## 7. Common pitfalls

1. **A rule that is right and annoying.** Think of the author who gets the question on a harmless change. When in doubt, miss it and write it down in [Detection](./DETECTION.md).
2. **Matching a word inside another.** `react` is not `react-dom`. Use `mentions()`.
3. **Swallowing errors.** An empty `catch` is a defect. Handle it, or write one line saying why ignoring is safe.
4. **Trusting that a list is complete.** GitHub cuts patches and pages. Compare with the counts.
5. **Names that say too much.** A finding carries a name, never the value next to it.

## 8. CI enforcement

| Gate (job ID)         | Enforces                                                                  |
| --------------------- | ------------------------------------------------------------------------- |
| `pr-template-check`   | Title format; PR body has the template's sections; ADR linked when required |
| `test-coverage-check` | Code changes come with test changes                                       |
| `sdd-check`           | `sdd.yaml` schema; Constitution traceability; internal doc links          |
| `audit-secrets`       | No secret-like strings in tracked files                                   |
| `verify`              | Lint, types, all tests with coverage thresholds, generated files          |
| `test-e2e`            | Every way a run can end, with the real entry point                        |
| `test-a11y`           | Structure of the comment                                                  |
| `test-github`         | This version of the action reads its own pull request on the real GitHub, and the command agrees |
| `codeql`              | Static security analysis                                                  |
| `known-unknowns`      | The KU Cards are answered in a comment and name what the diff contains |

**Auto-merge eligible** (if you enable it): patch and minor updates of development tools from the dependency bot with green checks, and docs-only changes. **Always human-reviewed:** everything else.

## 9. Escalation

| Situation                         | Action                                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| CI failure                        | Read the logs, reproduce locally, fix the cause, rerun. Never bypass.                          |
| Security finding                  | Stop. Read `docs/SECURITY_POLICY.md`. Fix, rescan. Document any accepted advisory in that file. |
| Accessibility regression          | Fix it, and extend `test/a11y/`.                                                               |
| Architecture violation            | Refactor to the layer contract, or write an ADR and get approval to change it.                 |
| Request conflicts with Constitution | Explain the conflict and refuse; propose a compliant alternative.                             |

**Emergency stop — halt and escalate to the owners listed in `.github/CODEOWNERS` if:** a way is found to make text from a pull request more than text, a diff can pass unread, a secret appears in a commit, or a release turns checks red for many users.

## 10. Subagents and parallel work

- Confirm a subagent has the tool permissions the task requires before dispatching it.
- A subagent failing on permissions is a blocking error to surface to the user, not something to route around silently.
- Give each worker disjoint files. Two writers never touch the same file.
- Verify a worker's claimed result (diff, tests) before reporting it as done.

## 11. Continuous improvement

Guardrails are living rules. When an incident, near-miss, or repeated review comment shows a gap:

1. Fix the immediate problem.
2. Add the rule: a lint check if automatable, else a line in `FORBIDDEN_PATTERNS.md` or `REVIEW_CHECKLIST.md`.
3. If it is an invariant, propose a Constitution amendment.
4. Record why in the PR description or an ADR.

## Related

- [Constitution](./CONSTITUTION.md) · [SDD Guide](./SDD_GUIDE.md) · [Forbidden Patterns](./FORBIDDEN_PATTERNS.md)
- [Review Checklist](./REVIEW_CHECKLIST.md) · [Engineering Standards](./ENGINEERING_STANDARDS.md) · [AI Agent Guide](./AI_AGENT_GUIDE.md)
