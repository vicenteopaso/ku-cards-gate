# SPEC-0006: Untrusted input and failing closed

| Field      | Value |
| ---------- | ----- |
| Status     | implemented |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-24 |
| Related    | ADR-0005, ADR-0008, ADR-0016, ADR-0018 |

> Written after the first version of the code, to put its intent on record ([ADR-0004](../../adr/0004-fit-the-template-to-a-github-action.md)).

## 1. Problem

Everything in a pull request can be written by a stranger, and the gate repeats some of it next to a token that can write comments. A gate that turns green when it could not read the diff would be worse than no gate.

## 2. Goals and non-goals

**Goals**

- Text from a pull request never becomes anything but text
- No pass without a complete diff

**Non-goals** (deliberately out of scope)

- Finding malicious code
- Protection against an author who lies

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a maintainer, I want to run the gate on pull requests from strangers without risk. |
| US-02 | P1 | As a reviewer, I want a green check to mean that the whole diff was looked at. |

## 4. Requirements

- REQ-0006-01: Text from a pull request MUST appear in the comment as plain text or as code: no links, mentions, references, images, HTML or formatting of its own.
- REQ-0006-02: Nothing the gate prints MUST be able to start a workflow command or a new line in the log.
- REQ-0006-03: Text that looks like a secret MUST be masked wherever the gate shows it.
- REQ-0006-04: An incomplete diff MUST NOT pass: every page is read, and the numbers of files and lines are compared with those GitHub reports.
- REQ-0006-05: If a patch is missing or cut short, the gate MUST compare the file with its version in the commit where the change left the base branch, as GitHub does for every patch. If that fails, the result is "Not checked".
- REQ-0006-06: If GitHub does not answer, the gate MUST try again up to three times, except when it posts a comment, and then report "Not checked".
- REQ-0006-07: The gate MUST change only a comment that a bot wrote and that starts with its marker.
- REQ-0006-08: The event, the settings and every API response MUST be checked before they are used.
- REQ-0006-09: The action MUST NOT import anything but Node modules and its own files, start a process, or evaluate text as code.
- REQ-0006-10: The documented workflow of the check MUST need no checkout and no permission beyond `contents: read` and `pull-requests: write`. The workflow that reads the answers (SPEC-0013) MUST need no checkout and no permission beyond those two and `actions: write`. The optional workflow that keeps the answers after a merge (SPEC-0008) MUST need no checkout and no permission beyond `contents: write` and `pull-requests: read`, and MUST NOT run on a pull request that is not merged.
- REQ-0006-11: An unexpected error MUST NOT show its details in the comment. They belong in the log.

## 5. Acceptance criteria

- AC-0006-01 (REQ-0006-01): Given an answer with `@octocat closes #12 <script>`, when the comment is written, then it shows these characters and nobody is notified.
- AC-0006-02 (REQ-0006-02): Given a package named `x%0A::error::y`, when the check fails, then the log has one line.
- AC-0006-03 (REQ-0006-03): Given an answer that contains a GitHub token, when the comment is written, then it shows `[hidden]` in its place.
- AC-0006-04 (REQ-0006-04): Given 3,400 changed files, of which GitHub lists 3,000, when the gate runs, then the result is `error` and the check fails.
- AC-0006-05 (REQ-0006-05): Given a `package.json` without a patch, when both versions can be read, then a new dependency in it is found. Given a file without a patch, and an export that the base branch gained in it after the change began, then the export is not reported as deleted.
- AC-0006-06 (REQ-0006-06): Given an API that answers 502, when the gate runs, then it asks three times and the check fails.
- AC-0006-07 (REQ-0006-07): Given a person who copies the marker into a comment, when the gate runs, then their comment stays as it is.
- AC-0006-08 (REQ-0006-08): Given an event whose commit is not a hash, when the gate starts, then it stops with a message.
- AC-0006-09 (REQ-0006-09): Given the source, when its imports are listed, then all are relative or built in.
- AC-0006-10 (REQ-0006-10): Given the three workflow templates, when their permissions are listed, then each has exactly its own, and none has a checkout.
- AC-0006-11 (REQ-0006-11): Given a fault inside the gate, when it runs, then the comment says that the log has more, and the check fails.

## 6. Cross-cutting concerns

- **Accessibility:** N/A: covered by SPEC-0004.
- **Security:** This spec.
- **Privacy:** No data leaves GitHub (CONSTITUTION-20).
- **Performance:** At most 30 pages of files. Waiting between tries is capped at 30 seconds.
- **Error states:** See REQ-0006-04 to REQ-0006-06 and REQ-0006-11.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[Security practices](../../SECURITY_POLICY.md) · [`src/domain/text.mjs`](../../../src/domain/text.mjs) · [`src/infra/github.mjs`](../../../src/infra/github.mjs)
