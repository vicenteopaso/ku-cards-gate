# Plan: SPEC-0006 Untrusted input and failing closed

| Field  | Value |
| ------ | ----- |
| Spec   | [spec.md](./spec.md) |
| ADR    | ADR-0005, ADR-0008 |
| Status | draft: Tier 2 needs the owner's approval |

## 1. Approach

All untrusted text passes through `src/domain/text.mjs` before it is shown. Outside data passes through `src/domain/event.mjs`. `NotChecked` is the one way to say that the diff or the settings could not be read, and it can never end in a pass. Decisions: [ADR-0005](../../adr/0005-plain-javascript-no-dependencies.md) and [ADR-0008](../../adr/0008-read-through-the-api.md).

## 2. Constitution check

| Invariant group | Complies? | Notes |
| --------------- | --------- | ----- |
| Governance (01–03, 16–18) | Yes | Approval by the owner is still open (CONSTITUTION-17) |
| Architecture (04–07) | Yes | Layers are enforced by lint |
| Security (08–11) | Yes | |
| Quality (12–15) | Yes | 15 is retired |
| The gate (19–22) | Yes | |

## 3. Design

- **Layers touched:** domain (`text.mjs`, `event.mjs`, `diff.mjs`), infra (`github.mjs`, `runner.mjs`), app (`gate.mjs`)
- **Data model and contracts:** The parts of the webhook payload and of the API responses that are used are listed in `types/index.d.ts`.

## 4. Testing strategy

| Requirement | Unit | E2E |
| ----------- | ---- | --- |
@@TABLE@@

## 5. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| A way to make Markdown active that nobody thought of | Medium | Medium | Characters are escaped by kind, not by known attack. Checked with GitHub's own parser, cmark-gfm. Mentions and references are added by GitHub later and could not be tested here. |
| A secret in a format the masking does not know | Medium | Medium | Names are shown, never values. The documentation says what masking cannot do. |
| GitHub changes the limit of listed files | Low | Low | The number of files is compared with the pull request, not only with the limit. |

## 6. Rollout and rollback

Part of the first release. Pin the previous release in the workflow.

## 7. Documentation to update

- [x] Reference docs, `sdd.yaml`, README
