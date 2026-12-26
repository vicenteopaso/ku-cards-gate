# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). A rule that asks in more cases is a minor version, because it can turn a green check red.

## [Unreleased]

### Added

- The logo of KU Cards at the top of the README.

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
