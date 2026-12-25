## Summary

<!--
  What changed and WHY, in a few sentences. Not just what.
  Title format: `type: short summary` where type is one of
  feat, fix, chore, docs, refactor, test, perf, ci.
  Section headings below are checked by CI (pr-template-check); keep them.
  Open with: gh pr create --template .github/PULL_REQUEST_TEMPLATE.md
-->

## Known unknowns

<!-- known-unknowns:start -->

<!-- How to answer: .github/ku-cards.md. Text in comments like this one does not count. -->

### KU-14 What did you assume and never check?

### KU-15 Which test would fail if you were wrong, and did you run it?

### KU-16 What did you add that nobody asked for?

<!-- Copy a heading out of this comment when the diff does it:

### KU-01 What did you add that someone else maintains?
(adds a package, or an action from another owner)

### KU-02 What happens to the data that already exists?
(adds or changes a migration, a table or a schema file)

### KU-03 What happens when the service you now call says no?
(calls a new host, or adds the client library of a known service)

### KU-04 Which test did you silence, and what was it checking?
(skips, removes or empties a test, or lets a test step fail in CI)

### KU-05 Who can do something now that they could not do before?
(widens access: workflow tokens, cloud or cluster roles, grants, code owners)

### KU-06 What has to be set before this runs anywhere but here?
(reads an environment variable or secret that was not there before)

### KU-07 Who already calls this, and what breaks for them?
(removes or changes something in an API description, a schema or the entry points of a package)

### KU-08 What does the pipeline no longer stop?
(removes or loosens a check: a CI step, a hook, a threshold, a lint rule)

### KU-09 What did you delete, and how do you know nobody needs it?
(deletes a source file or an exported name)

### KU-10 Which failure will nobody hear about now?
(catches an error and drops or only logs it, or ignores a failing command)

### KU-11 What happens at ten times the load?
(sets a timeout, retries, a batch, page or pool size, concurrency, memory or replicas)

### KU-12 Who turns this off, and when is it deleted?
(uses a feature flag that was not there before)

### KU-13 Where does this code come from, and may you use it?
(adds vendored or minified code, a licence header with another name, or code copied from a page)

-->

<!-- known-unknowns:end -->

## Related Issue and Spec

<!-- Fixes #123 · Spec: docs/specs/NNNN-slug/spec.md · "None (Tier 0)" if no spec is needed -->

## Type of Change

<!-- Tick at least one. -->

- [ ] `feat` — new feature or enhancement
- [ ] `fix` — bug fix (includes a regression test)
- [ ] `refactor` — no behavior change
- [ ] `perf` — performance improvement
- [ ] `docs` — documentation only
- [ ] `test` — tests only
- [ ] `ci` / `chore` — tooling, dependencies, configuration

**Change tier** (see [SDD Guide](../docs/SDD_GUIDE.md)): `0` / `1` / `2`

**Can this turn a green check red for users?** yes / no

## Architecture Decision Record (ADR)

<!-- Link the ADR for architecture changes: [ADR-NNNN](../docs/adr/NNNN-title.md) -->

**Architecture change?**

- [ ] Yes — `architecture-change` label added and ADR linked above
- [ ] No

## Governance Compliance

- [ ] Complies with the [Constitution](../docs/CONSTITUTION.md)
- [ ] Aligned with [`sdd.yaml`](../sdd.yaml), or updated in this PR
- [ ] Follows [Engineering Standards](../docs/ENGINEERING_STANDARDS.md) and [Architecture](../docs/ARCHITECTURE.md)
- [ ] Spec status and index updated (or no spec needed)
- [ ] [Detection](../docs/DETECTION.md), [Configuration](../docs/CONFIGURATION.md) and other reference docs updated where relevant

## Quality Checks

- [ ] `pnpm verify` passes
- [ ] Tests added or updated, citing requirement IDs where applicable
- [ ] A changed detector has a test that triggers it and a lookalike that must not
- [ ] `pnpm generate` run, and the sample comments read (if the comment changed)
- [ ] Reviewed against the [Review Checklist](../docs/REVIEW_CHECKLIST.md)

## AI Guardrails Compliance

<!-- Required for every PR. AI-assisted work: you are accountable for every line. -->

- [ ] Reviewed [AI Guardrails](../docs/AI_GUARDRAILS.md) and [Forbidden Patterns](../docs/FORBIDDEN_PATTERNS.md)
- [ ] No security control, gate, or test was weakened, skipped, or removed
- [ ] External input validated at the boundary; text from pull requests shown only through `src/domain/text.mjs`
- [ ] No secrets or credentials committed
- [ ] Layer boundaries respected; diff is scoped to the request
- [ ] AI-assisted: yes / no — claims in this PR are backed by commands run

## Risk and Rollback

<!-- What could go wrong, how you'd notice, and how to revert. "Low risk; revert the PR" is fine when true. -->

## Additional Notes (optional)

<!-- Skipped checklist items with reasons, follow-ups. -->
