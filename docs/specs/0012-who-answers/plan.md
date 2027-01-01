# Plan: SPEC-0012 Say who has to answer

| Field  | Value |
| ------ | ----- |
| Spec   | [spec.md](./spec.md), with REQ-0001-10 to -12 of [SPEC-0001](../0001-find-the-answers/spec.md) |
| ADR    | [ADR-0017](../../adr/0017-who-has-to-answer.md) |
| Status | approved |

## 1. Approach

Every answer gets a second value next to its text: who wrote it. The account decides for bots and apps, and a line below the answer for everyone else. The setting `answeredBy` says for each card who may close it. An answer by the wrong one is judged like any other and then kept open as a draft.

## 2. Constitution check

| Invariant group | Complies? | Notes |
| --------------- | --------- | ----- |
| Governance (01–03, 16–18) | Yes | The owner asked for it on 2027-01-02. |
| Architecture (04–07) | Yes | Rules in `domain/byline.mjs` and `domain/replies.mjs`, requests in `infra/github.mjs` |
| Security (08–11) | Yes | The setting comes from the base branch. Names go through `domain/text.mjs`. |
| Quality (12–15) | Yes | |
| The gate (19–22) | Yes | CONSTITUTION-21: the documentation and the ADR say that a person's account proves nothing |

## 3. Design

| Layer | New or changed |
| ----- | -------------- |
| domain | `byline.mjs` (new): reads the signature, and compares it with the setting. `replies.mjs` (new): which comments count, and the newest answer that suits the setting. `config.mjs`: `answeredBy`. `judge.mjs`: a draft keeps its card open |
| app | `replies.mjs` (new): comments and rights, in order |
| infra | `github.mjs`: the rights of an account |
| ui | `comment.mjs`: who wrote it, drafts, and a text to copy for each group |

## 4. Testing strategy

| Requirement | Unit | E2E |
| ----------- | ---- | --- |
| REQ-0012-01, -02 | config | |
| REQ-0012-03 to -05 | replies, judge | the check against the local GitHub |
| REQ-0012-06 | comment | the same |

## 5. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| An agent signs as a person | Medium | High where it matters | The text for agents forbids it. An account of its own for the agent makes it impossible. Said wherever the setting is explained. |
| A person forgets to sign and wonders why the card is open | Medium | Low | The card says what is missing, and the text to copy has the line already. |
| An integration posts for a person and counts as a bot | Low | Low | In [Detection](../../DETECTION.md#who-wrote-an-answer), under "False alarm" |

## 6. Rollout and rollback

Off by default, so no check changes. To go back, take the setting out.

## 7. Documentation to update

- [x] `docs/CONFIGURATION.md`, `docs/DETECTION.md`, the schema of the settings
- [x] `README.md`, the text for authors, the install prompt
- [x] `CHANGELOG.md`
