# Plan: SPEC-0011 Follow up on an answer that calls for action

| Field  | Value |
| ------ | ----- |
| Spec   | [spec.md](./spec.md) |
| ADR    | [ADR-0015](../../adr/0015-follow-up-when-an-answer-calls-for-it.md) |
| Status | approved |

## 1. Approach

One new module, `src/domain/followup.mjs`, takes an answer apart: the text, and the line that starts with `Follow-up:`. It looks for the fixed words in the text, and says whether somebody has dealt with them. `judge.mjs` notes the result with each answer, `ui` shows it, and `app/gate.mjs` decides about the check.

## 2. Constitution check

| Invariant group | Complies? | Notes |
| --------------- | --------- | ----- |
| Governance (01–03, 16–18) | Yes | The owner approved the ADR on 2026-12-31 |
| Architecture (04–07) | Yes | Rules in `domain`, wording in `ui` |
| Security (08–11) | Yes | Words from an answer are shown through `src/domain/text.mjs` |
| Quality (12–15) | Yes | The new part of the comment has a heading |
| The gate (19–22) | Yes | No model, no request. The comment still says that it cannot judge an answer. |

## 3. Design

- **What the judge sees** is the answer without its follow-up (REQ-0011-07). What the comment and the ledger show is all of it.
- **`Follow-up: open …` always stays at the top**, unless it names an issue.
- **`Follow-up:` with one word** such as "none", "done" or "later" says too little. The rules for a vague answer decide, so there is one list.
- **Which answers:** those that count, and those that only miss a name from the diff. An answer that has to be written again is not looked at.
- **The setting** is `followUps`, with `"show"` and `"block"`.

## 4. Testing strategy

| Requirement | Unit | E2E | A11y |
| ----------- | ---- | --- | ---- |
| REQ-0011-01, -02, -03, -07 | followup, one answer that triggers each pattern and one lookalike that must not | | |
| REQ-0011-04, -06 | comment | | heading, meaning without colour |
| REQ-0011-05 | config | the action with both values and in both modes | |
| REQ-0011-08 | text for authors | | |

The hostile lines of the detector tests also run through the new patterns.

## 5. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| Too many answers are pointed to, and people stop reading | Medium | Medium | It never fails the check on its own. ADR-0015 says when to shorten the list. |
| A team sets `"block"` and authors learn to avoid the words | Medium | Low | The reviewer sees every answer |

## 6. Rollout and rollback

A minor version. No check changes its result without the setting. To go back, remove the setting or pin the version before.

## 7. Documentation to update

- [ ] `docs/DETECTION.md`: the words
- [ ] `docs/CONFIGURATION.md` and the schema: the setting
- [ ] `docs/components/pull-request-comment.md` and the examples: the new part
- [ ] The templates for authors
- [ ] `CHANGELOG.md`
