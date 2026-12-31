# SPEC-0010: Run in any pipeline

| Field      | Value |
| ---------- | ----- |
| Status     | draft: what [ADR-0014](../../adr/0014-the-gate-keeps-the-answers.md) changes waits for approval. Requirements marked "(proposed)" have no code yet |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-26 |
| Related    | SPEC-0006, SPEC-0008, ADR-0013, ADR-0014 |

## 1. Problem

Many teams do not build on GitHub Actions. They use GitLab, Jenkins, CircleCI, Azure DevOps or Bitbucket, and cannot use the gate.

## 2. Goals and non-goals

**Goals**

- Three setups that cover nearly everybody: GitHub, GitLab, and any other pipeline
- One command behind the last two, with the same questions and the same verdict as on GitHub
- On GitLab, answers in the description of the merge request, as on GitHub

**Non-goals** (deliberately out of scope)

- Comments outside GitHub, which need a key with write access
- A package on npm or a container image
- A command that talks to a server. The pipeline fetches the description and hands it over as a file.
- Saving the answers in the ledger from GitLab. That comes later.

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
- REQ-0010-04: It MUST read the answers from the description when it gets one (REQ-0010-09), and from the ledger otherwise. It MUST read the settings from the target branch. What it does not know, such as the author, MUST NOT be a reason to skip a change.
- REQ-0010-05: The log MUST say which questions are open, why, and what to do.
- REQ-0010-06: The report MUST be JUnit with one entry for each question.
- REQ-0010-07: Text from the change MUST NOT give orders to the pipeline, break the report, or lead the reports to another place.
- REQ-0010-08: The repository MUST offer a setup for GitLab, Jenkins, CircleCI, Azure DevOps and Bitbucket, whose commands work as they are written.
- REQ-0010-09 (proposed): The command MUST accept the description as a file, with `--description-file <path>`. If that file is missing or cannot be read, the result MUST be an error in every mode, and never "0 answered". An empty file is an empty description.
- REQ-0010-10 (proposed): With a description, the log MUST say to edit the description and then to run the job again, because the edit alone starts nothing.
- REQ-0010-11 (proposed): The setup for GitLab MUST fetch the complete description with the token of the job, from the project that the merge request belongs to. Only when that fails, it MAY use `CI_MERGE_REQUEST_DESCRIPTION`, and only when GitLab says that this text is not cut. With neither, the job MUST fail.

## 5. Acceptance criteria

- AC-0010-01 (REQ-0010-01): Given a change that adds a package without an answer, when the command runs, then KU-01 is open and the exit code is 1. Also for renamed, deleted, binary and oddly named files.
- AC-0010-02 (REQ-0010-02): Given the variables of GitLab, Bitbucket, Azure DevOps or Jenkins, when the command runs without options, then it finds both.
- AC-0010-03 (REQ-0010-03): Given a clone with a part of the history, when the command runs in `advise` mode, then it still fails and says what is missing.
- AC-0010-04 (REQ-0010-04): Given a change that turns a card off, when the command runs, then the card is still asked.
- AC-0010-05 (REQ-0010-05): Given an open question, when the log is read, then it has the question, the reason and the name of a file to add.
- AC-0010-06 (REQ-0010-06): Given four questions and one open, when the report is read, then it has four entries and one failure.
- AC-0010-07 (REQ-0010-07): Given a link in the folder for the reports, when they are written, then nothing outside changes.
- AC-0010-08 (REQ-0010-08): Given a fresh clone and the variables of a tool, when the lines of its setup run, then they end with the open question.
- AC-0010-09 (REQ-0010-09): Given a file with every answer, when the command runs, then the exit code is 0. Given a path without a file, when it runs in `advise` mode, then it fails and names the path.
- AC-0010-10 (REQ-0010-10): Given a description with an open question, when the log is read, then it says to edit the description and to run the job again, and it names no file to add.
- AC-0010-11 (REQ-0010-11): Given a description of 4,000 characters whose last answer is at the end, when the lines of the setup run, then that answer counts. Given a server that refuses and a text that is cut, then the job fails.

## 6. Cross-cutting concerns

- **Accessibility:** Plain text without colour.
- **Security:** No key of its own and no server for the command. On GitLab the job reads one merge request with the token that GitLab gives to every job. One module may start `git`, without a shell (ADR-0013). In most tools the author can edit the pipeline in the same change, which the guide says.
- **Privacy:** Nothing leaves the pipeline and its own GitLab server.
- **Performance:** About a second for 25 files.
- **Error states:** Shallow clone, missing branch, no common commit, unknown number, file too large.
- **i18n / localization:** English, like the cards.
- **SEO:** N/A: no public pages.

## 7. Open questions

- Which of the setups work inside the real tools? The command is tested, the tools are not. The issue form asks for reports.
- For the owner, see question 2 in [SPEC-0008](../0008-keep-a-ledger/spec.md#7-open-questions): the tools where nothing can fetch the description.

## 8. References

[ADR-0013](../../adr/0013-one-command-for-every-other-pipeline.md) · [ADR-0014](../../adr/0014-the-gate-keeps-the-answers.md) · [Merge request pipelines in GitLab](https://docs.gitlab.com/ci/pipelines/merge_request_pipelines/) · [What a job token can read](https://docs.gitlab.com/ci/jobs/ci_job_token/) · [`templates/pipelines/`](../../../templates/pipelines) · [Configuration](../../CONFIGURATION.md)
