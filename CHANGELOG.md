# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). A rule that asks in more cases is a minor version, because it can turn a green check red.

## [Unreleased]

## [0.4.0]

Questions and answers are in one place now, the comment with the cards. You decide who has to answer. An answer starts nothing but the gate, and keeping it takes no second pull request.

**Before you upgrade on GitHub:**

1. **Add [`ku-cards-answers.yml`](./templates/.github/workflows/ku-cards-answers.yml)** next to `ku-cards.yml`. Without it an answer counts only when somebody runs the check again.
2. **Move the mode into the settings,** as `"mode": "advise"` in `.github/ku-cards.json`. The input of the action still works, but the new workflow does not see it.
3. **If you keep a ledger,** replace [`ku-cards-save.yml`](./templates/.github/workflows/ku-cards-save.yml). Files that are in the folder stay. You can turn off "Allow GitHub Actions to create and approve pull requests" if nothing else needs it.
4. **Take the section "Known unknowns" out of your pull request template,** and copy [`ku-cards.md`](./templates/.github/ku-cards.md) again.

**This turns open pull requests red:** answers in their description no longer count. Post them as a comment. The gate says so where it finds some. On GitLab and in other pipelines, answers stay where they are.

### Added

- Answers in comments. The author, bots, and accounts that may write to the repository can answer. The gate moves an answer onto its card and folds the comment that it came from.
- `"answeredBy"`: a person has to answer, an agent has to, or either may. For all cards, or for single ones. The comment says who gave each answer. An answer from the wrong one is kept as a draft.
- An action that follows an answer, `vicenteopaso/ku-cards-gate/answer`. It updates the comment, and runs the check again only when its verdict has changed. No other workflow runs, and no commit is needed.
- `"mode"` in the settings.

### Changed

- The comment shows every card that is asked as a picture, up to twelve. Once a card is answered, its white part is filled in. What is open comes first, with a text to copy.
- The ledger on GitHub is made of [Git notes](https://git-scm.com/docs/git-notes) on the merged commits, in `refs/notes/ku-cards`. It adds no commit to a branch, opens no pull request and starts no CI. Its workflow needs `pull-requests: read` instead of `write`. Read them with `git log --notes=ku-cards`, or on the page that the comment links to.
- A check that runs again reads the pull request as it is now, and not as it was when it first ran.
- The install prompt sets up all of this, and asks who has to answer.

### Removed

- Answers in the description, on GitHub.
- The pull request template for GitHub. For GitLab there is [one for merge requests](./templates/pipelines/merge-request-template.md).
- The pull request that brought the answers of others, and its branch `ku-cards/entries`.

## [0.3.0]

**Before you upgrade:**

1. **Correct the settings on your default branch** if one of them does nothing (see Fixed). Until they are right, every pull request says "Not checked", also the one that corrects them.
2. **If you keep a ledger on GitHub,** add the [workflow that saves the answers](./templates/.github/workflows/ku-cards-save.yml). Without it nothing is kept, unless the author still adds a file.

Three things can turn a green check red: the footer and the settings under Fixed, and a known kind of key or password in the description of a repository that keeps a ledger.

### Added

- Answers that call for action are pointed out: at the top of the comment, and as a warning of the check. An issue or a line such as `Follow-up: none, it is internal.` below the answer deals with it. `"followUps": "block"` makes the check fail until somebody has.
- A second, optional action, `vicenteopaso/ku-cards-gate/save`. After a merge it saves the answers from the description as a file in the ledger. Where the default branch takes no direct commit, it opens one pull request for them.
- The command reads the description from a file, with `--description-file`. The setup for GitLab fetches the description and uses it.

### Changed

- With a ledger, the check reads the answers in the description. Nobody has to write a file any more. For this one release, answers in a new file count as well.
- The text for authors, `ku-cards.md`, is one text for every pipeline. Only KU-14 is under "Answer this every time", because a shuffle draws the other two. It asks authors to read their answers again before the check does, and to read what the check says also when it passes. Copy it and the README of the folder again.
- The install prompt sets up the workflow that saves the answers, and says what it may do before you choose. It starts its branch from the default branch on the server, puts the instructions for agents into `AGENTS.md`, and says early when no check can stop a merge, as in a private repository on GitHub Free.

### Removed

- `templates/CLAUDE.md`. Claude Code reads `AGENTS.md` by itself from version 2.1.277, while there is no `CLAUDE.md`.

### Fixed

- A footer below the last answer no longer counts as that answer: a line that starts with 🤖, `Co-Authored-By`, `Signed-off-by`, a horizontal rule, or `Closes #12`. An empty last answer passed when one of these followed it.
- Settings that can never have an effect are refused, with what to write instead: patterns such as `docs/`, `./docs/**`, `/docs/**`, `!src/**` and `*.{png,svg}`, and a setting that is in the file twice, of which only the last one counted.
- An open pull request gets the settings, the ledger and the manifests that its base branch has now, not those from the day it was opened.
- A file without a patch is compared with the commit where the change began. KU-09 reported an export as deleted when the base branch had gained it since.
- KU-08 leaves a job alone that waits for more jobs than before. It names only the jobs that are gone from `needs`.

## [0.2.0]

### Added

- The logo of KU Cards at the top of the README.

### Changed

The first installation in another repository showed these.

- The comment says who asks whom: "A question you could ask the author", optional and not checked, in place of "For the reviewer to ask".
- A ledger answer is refused as repeated only when it has more than eight words, so "I did not check" can be true twice.
- An answer that nobody asked for never fails the check, and the headline counts it apart from the questions.
- KU-13 takes a copyright line only with a sign or a year. KU-04 follows a test title that moved to the next line, and names the test that was deleted rather than the renamed one. KU-10 leaves alone a command that already ignored its failure.
- KU-01 does not ask about a package that another manifest on the base branch already has.
- The reviewer's question no longer falls back on a card about a situation that the change is not in.
- A deleted or changed ledger entry comes with the command that brings it back.
- The install prompt: three choices for whose pull requests, no shuffle by default, no ledger by default when nobody can be asked about a public repository, documentation-only CI filters, `AGENTS.md` and `CLAUDE.md` created when missing, and what a required check would stop.

### Fixed

- In a merge queue the runs of the workflow no longer cancel each other.
- The Markdown that other repositories copy passes Prettier.

## [0.1.0]

### Added

- The gate: finds the cards a diff triggers, checks the answers in the description, writes one comment, and fails or advises.
- Detection of new dependencies, data changes, external services, silenced tests, permissions, environment variables, changed interfaces, weaker pipelines, deleted code, swallowed errors, limits, feature flags and borrowed code.
- Three questions every time, optional ones for the author, one suggestion for the reviewer that suits the diff, and cards for releases that stay away until a team says what a release is.
- Settings to turn cards on or off, require more, add cards, ignore paths, and limit which pull requests are checked.
- Governance after web-app-sdd-template: constitution, `sdd.yaml`, decision records, feature specs whose requirements are cited by tests, and guardrails in CI.
- Templates: workflow, pull request template, and one instruction file for Claude Code, GitHub Copilot and Codex to point to.
- The setting `shuffle`: one fixed card, KU-14 or one of your choice, and two that are drawn for each pull request. A question that gets "nothing" or "n/a" is replaced once.
- The setting `ledger`: the answers are kept in the repository. Each pull request brings them in a new file, and older entries cannot be changed. An answer that the ledger already has does not count.
- A prompt that lets a coding agent install the gate: `templates/install-prompt.md`.
- A command for every pipeline that is not GitHub Actions, with ready-made setups for GitLab, Jenkins, CircleCI, Azure DevOps and Bitbucket in `templates/pipelines/`. It reads the change with Git, keeps the answers in the ledger, and shows the questions in the log and in a test report.
- Tests that try thousands of random texts and changes, and a job that runs each new version of the action on the real GitHub.
- A place to say what does not work: a link in every comment, a form for setup problems, and a request for feedback at the end of the prompt.
- KU Cards 0.1.0, with 52 cards.

The action runs on every pull request of this repository. It has not run on a pull request from a fork, and the setups for GitLab, Jenkins, CircleCI, Azure DevOps and Bitbucket have only run in containers, not inside those tools.
