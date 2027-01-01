# SPEC-0005: Settings and modes

| Field      | Value |
| ---------- | ----- |
| Status     | implemented |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-24 |
| Related    | ADR-0008 |

> Written after the first version of the code, to put its intent on record ([ADR-0004](../../adr/0004-fit-the-template-to-a-github-action.md)).

## 1. Problem

Teams differ: some want the gate on pull requests by agents only, some have a folder nobody needs to be asked about, some want a question of their own. A setting that is silently ignored would look like a gate that works.

## 2. Goals and non-goals

**Goals**

- Useful without any settings
- A gentle way to start
- Mistakes in the settings are noticed at once

**Non-goals** (deliberately out of scope)

- Settings for each person or folder
- Changing the wording of the built-in cards

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a team lead, I want to try the gate without blocking anyone. |
| US-02 | P2 | As a maintainer, I want to ask only on pull requests with the label `agent`. |
| US-03 | P2 | As a security engineer, I want settings that a pull request cannot change for itself. |

## 4. Requirements

- REQ-0005-01: The gate MUST work without a settings file. By default it skips pull requests by Dependabot and Renovate.
- REQ-0005-02: In mode `block` the check MUST fail when a card is open. In mode `advise` it MUST NOT fail for any reason that a pull request can cause.
- REQ-0005-03: Each card MUST accept `on`, `off` and `required`. `required` asks it on every pull request.
- REQ-0005-04: Custom cards MUST be asked every time, or when a changed file matches one of their paths.
- REQ-0005-05: Files that match `ignore` MUST NOT be read. A pull request with only such files is skipped.
- REQ-0005-06: `only` and `skip` MUST limit the gate by label or author. `skip` wins.
- REQ-0005-07: A mistake in the settings MUST stop the gate with a message that says where it is.
- REQ-0005-08: Settings MUST be read from the base branch as it is when the check runs, also for a pull request that was opened before they changed, and never from the pull request. The comment MUST point out when a pull request changes the settings or the workflow of the gate.
- REQ-0005-09: The action MUST report `result` and `open` as outputs.
- REQ-0005-10: In a merge queue the gate MUST report success without checking. On any event without a pull request it MUST fail.
- REQ-0005-11: An unknown mode or an empty token MUST be an error, not a default.
- REQ-0005-12: Cards of kind `release` MUST stay out of the way until the settings say what a release is, by base branch or by label. For a release the comment MUST suggest one of them, or, when the settings name cards, the gate MUST require these.
- REQ-0005-13: A setting that can have no effect MUST be a mistake (REQ-0005-07), and the message MUST say what to write instead: a pattern that starts with `./`, `/` or `!`, ends with `/`, or has a choice such as `{a,b}`, and a setting that is there twice, of which only the last would count.
- REQ-0005-14: The settings MUST accept `mode`, so that the check and the workflow that reads the answers act alike. The input of the action, when it is set, goes first. With neither, the mode is `block`.

## 5. Acceptance criteria

- AC-0005-01 (REQ-0005-01): Given a repository without a settings file, when a pull request is opened, then the default cards are asked.
- AC-0005-02 (REQ-0005-02): Given an open card and mode `advise`, when the gate runs, then it comments, warns and exits with 0.
- AC-0005-03 (REQ-0005-03): Given `"KU-27": "required"`, when a pull request does not answer it, then KU-27 is open.
- AC-0005-04 (REQ-0005-04): Given a card with the path `src/pay/**`, when `src/pay/a/b.ts` changes, then the card is asked.
- AC-0005-05 (REQ-0005-05): Given `"ignore": ["*.md"]`, when only `README.md` changes, then the result is `skipped`.
- AC-0005-06 (REQ-0005-06): Given `"only": {"labels": ["agent"]}`, when a pull request has no such label, then the result is `skipped`.
- AC-0005-07 (REQ-0005-07): Given the unknown setting `card`, when the gate runs, then the result is `error` and the message names `card`.
- AC-0005-08 (REQ-0005-08): Given a pull request that turns KU-01 off for itself, when the gate runs, then KU-01 is still asked and the comment says that the settings change. Given an open pull request, when KU-15 is turned off on the base branch and the gate runs again, then KU-15 is not asked.
- AC-0005-09 (REQ-0005-09): Given one open card, when the gate ends, then `result` is `fail` and `open` is its number.
- AC-0005-10 (REQ-0005-10): Given the event `push`, when the gate runs, then it exits with 1 and names the event.
- AC-0005-11 (REQ-0005-11): Given the mode `blok`, when the gate starts, then it exits with 1 and names the allowed modes.
- AC-0005-12 (REQ-0005-12): Given `"release": {"branches": ["production"], "cards": ["KU-42"]}`, when a pull request into `production` does not answer KU-42, then KU-42 is open. Into `main`, it is not asked.
- AC-0005-13 (REQ-0005-13): Given `"ignore": ["docs/"]`, when the gate runs, then the result is `error` and the message says to write `docs/**`. Given two `skip`, then the message names `skip`.
- AC-0005-14 (REQ-0005-14): Given `"mode": "advise"` and no input, when a question is open, then the check does not fail. Given the input `block` as well, then it does.

## 6. Cross-cutting concerns

- **Accessibility:** N/A: no screens.
- **Security:** See REQ-0005-08. The labels and authors come from the event, not from the description.
- **Privacy:** N/A: no personal data beyond the account name of the author, which is compared and not stored.
- **Performance:** Two requests: where the base branch is, and the settings.
- **Error states:** See REQ-0005-07 and REQ-0005-11.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[Configuration](../../CONFIGURATION.md) · [`src/domain/config.mjs`](../../../src/domain/config.mjs)
