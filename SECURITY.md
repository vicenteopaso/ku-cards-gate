# Security Policy

## Reporting a vulnerability

Please report security issues **privately**, with [GitHub private vulnerability reporting](https://github.com/vicenteopaso/ku-cards-gate/security/advisories/new). There is no address for reports by email.

Do not open public issues or pull requests for new, undisclosed vulnerabilities.

Include, if you can:

- What an attacker can do, and who is affected
- The comment, file name or lines of a diff that cause it, and the version of the gate
- Do **not** include real secrets or personal data in the report

## What to expect

- Acknowledgement within a few business days, best effort.
- A fix or mitigation plan once the report is triaged, with updates as work progresses.
- Coordinated disclosure: please give us reasonable time to fix before publishing. We are glad to credit reporters on request after a fix ships.

## Scope

In scope: the action, its templates and the workflows of this repository. In particular: text from a pull request that becomes more than text in the comment or the log, a pass without a complete diff, an answer that counts although its author may not answer, and any use of a token beyond reading the diff and the comments, writing one comment and folding others, running the check again, and keeping the answers after a merge if you have turned that on.

Out of scope: an author who gives a false answer, a change that the rules do not recognise ([known limits](./docs/DETECTION.md)), and vulnerabilities in GitHub.

## What the gate does with untrusted input

- **No shell.** Comments and descriptions are read by JavaScript. They are never put into a command, and the documented workflows have no `run:` step.
- **No code from the pull request.** The gate needs no checkout.
- **`pull_request`, not `pull_request_target`.** For forks the token is read-only and the gate writes to the job summary.
- **Least privilege.** The check has `contents: read` and `pull-requests: write`, nothing else. The workflow for answers also has `actions: write`, to run the check again. It starts with a comment, comes from the default branch and runs nothing from the pull request. The optional workflow that keeps the answers has `contents: write` and `pull-requests: read`. It starts after the merge.
- **Not everyone can answer.** Only the author, bots, and accounts that may write to the repository.
- **Quoted text stays text.** No mentions, links, references or HTML.
- **Secrets.** The gate reports names from the diff, never values. Text it shows is masked where it looks like a token or a key. The masking knows common formats and cannot know all of them. If a secret is in a diff, replace it.
- **Fails closed.** If the diff or the settings cannot be read, the check does not pass.

## Automated protections

- Audit of the development tools on every manifest change and weekly; high and critical findings block merge. The action itself has no dependencies.
- Static analysis with CodeQL on PRs and weekly.
- Secret scanning in CI and in the pre-commit hook (`scripts/scan-secrets.mjs`).

The threat model and the rules for contributors are in [`docs/SECURITY_POLICY.md`](./docs/SECURITY_POLICY.md).
