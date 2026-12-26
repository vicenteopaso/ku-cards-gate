# SPEC-0010: Run in any pipeline

| Field      | Value |
| ---------- | ----- |
| Status     | draft: built and tested, waiting for the owner's review |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-26 |
| Related    | SPEC-0006, SPEC-0008, ADR-0013 |

## 1. Problem

Many teams do not build on GitHub Actions. They use GitLab, Jenkins, CircleCI, Azure DevOps or Bitbucket, and cannot use the gate.

## 2. Goals and non-goals

**Goals**

- Three setups that cover nearly everybody: GitHub, GitLab, and any other pipeline
- One command behind the last two, with the same questions and the same verdict as on GitHub

**Non-goals** (deliberately out of scope)

- Comments outside GitHub, which need a key with write access
- A package on npm or a container image

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a team on GitLab, I want to paste one job and see the questions in the merge request. |
| US-02 | P1 | As a team on another tool, I want one command that I can run there. |
| US-03 | P2 | As a maintainer, I want one thing to look after, not one for each tool. |

## 4. Requirements

- REQ-0010-01: The command MUST read the same changes from a clone that the action reads from GitHub, and ask the same questions.
- REQ-0010-02: It MUST take the number and the target branch from the tool where the tool says them, and from its options otherwise. Options come first.
- REQ-0010-03: It MUST NOT pass when the number, the branch, the history or a file could not be read, and nothing in the change may hide a file from it.
- REQ-0010-04: It MUST read the answers from the ledger, and the settings from the target branch. What it does not know, such as the author, MUST NOT be a reason to skip a change.
- REQ-0010-05: The log MUST say which questions are open, why, and what to do.
- REQ-0010-06: The report MUST be JUnit with one entry for each question.
- REQ-0010-07: Text from the change MUST NOT give orders to the pipeline, break the report, or lead the reports to another place.
- REQ-0010-08: The repository MUST offer a setup for GitLab, Jenkins, CircleCI, Azure DevOps and Bitbucket, whose commands work as they are written.

## 5. Acceptance criteria

- AC-0010-01 (REQ-0010-01): Given a change that adds a package without an answer, when the command runs, then KU-01 is open and the exit code is 1. Also for renamed, deleted, binary and oddly named files.
- AC-0010-02 (REQ-0010-02): Given the variables of GitLab, Bitbucket, Azure DevOps or Jenkins, when the command runs without options, then it finds both.
- AC-0010-03 (REQ-0010-03): Given a clone with a part of the history, when the command runs in `advise` mode, then it still fails and says what is missing.
- AC-0010-04 (REQ-0010-04): Given a change that turns a card off, when the command runs, then the card is still asked.
- AC-0010-05 (REQ-0010-05): Given an open question, when the log is read, then it has the question, the reason and the name of a file to add.
- AC-0010-06 (REQ-0010-06): Given four questions and one open, when the report is read, then it has four entries and one failure.
- AC-0010-07 (REQ-0010-07): Given a link in the folder for the reports, when they are written, then nothing outside changes.
- AC-0010-08 (REQ-0010-08): Given a fresh clone and the variables of a tool, when the lines of its setup run, then they end with the open question.

## 6. Cross-cutting concerns

- **Accessibility:** Plain text without colour.
- **Security:** No key and no server. One module may start `git`, without a shell (ADR-0013). In most tools the author can edit the pipeline in the same change, which the guide says.
- **Privacy:** Nothing leaves the pipeline.
- **Performance:** About a second for 25 files.
- **Error states:** Shallow clone, missing branch, no common commit, unknown number, file too large.
- **i18n / localization:** English, like the cards.
- **SEO:** N/A: no public pages.

## 7. Open questions

- Which of the setups work inside the real tools? The command is tested, the tools are not. The issue form asks for reports.

## 8. References

[ADR-0013](../../adr/0013-one-command-for-every-other-pipeline.md) · [`templates/pipelines/`](../../../templates/pipelines) · [Configuration](../../CONFIGURATION.md)
