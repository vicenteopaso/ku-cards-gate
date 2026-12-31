# Security Practices

Engineering-side security guidance. For reporting a vulnerability, see the root [`SECURITY.md`](../SECURITY.md).

## 1. Principles

1. Security controls are never weakened to unblock a change (CONSTITUTION-08). Fix the root cause.
2. Everything in a pull request is hostile until it has been checked or made safe.
3. Least privilege: two permissions for the check, one host, no keys. Only the optional workflow that saves answers may write files.
4. Secure by default: the workflow we document is the safe one.

## 2. Threat model

Review it when an input, a request or a permission is added.

| Asset / surface | Threats | Controls |
| --- | --- | --- |
| The comment | A stranger's text becomes a link, a mention, HTML, or a fake result | `quote`, `code` and `inert` in `src/domain/text.mjs`; invisible characters and text direction marks removed |
| The log | Text starts a workflow command | Everything printed goes through `command()` |
| The token | Used for something else, or leaked | Read in one module, sent to one host, never printed; two permissions for the check |
| The token that can write files | A stranger gets a file or a commit of their choice into the repository | A workflow of its own that starts after the merge, never from an open pull request; no checkout in the documented workflow; the check does not even load the module that writes; the folder comes from the settings on the default branch, and the name of the file is a number and plain letters |
| The ledger | A secret or a faked answer stays for good | Only answers under a heading of a card are saved. The check and the save both look for known kinds of secrets; the check refuses changes to older entries. The author can edit the description between the last check and the save |
| The runner | Code from the pull request runs next to the token | No checkout, no processes, no `pull_request_target` in the documented workflow |
| The result | Green although the diff was not read | Counts of files and lines are compared; `NotChecked` cannot pass |
| The settings | A pull request loosens its own gate | Read from the base branch; changes are pointed out |
| Our own comment | A person fakes it | Only a bot's comment with the marker is replaced |
| Secrets in a diff | Repeated in the comment | Names only, never values; known formats are masked |
| Patterns | A crafted line keeps the gate busy | Lines are cut at 2,000 characters; hostile lines are part of the tests |
| Supply chain | A dependency is taken over | No runtime dependencies. Development tools are locked and audited. Actions are pinned to commits. |

What the gate cannot protect against is listed in [Detection](./DETECTION.md#ways-around-it).

## 3. Rules for code

- **Untrusted text** is anything from the description, a file name, a line of the diff, a label, a branch name, or an API response. Show it through `src/domain/text.mjs`. Never put it into a shell, a regular expression without escaping it, or `eval`.
- **Regular expressions** run on hostile lines. Avoid two open repetitions next to each other. The test for REQ-0002-10 has to stay quick.
- **Errors** that were not expected are described in the log only ([Error Handling](./ERROR_HANDLING.md)).
- **A new request** needs a row in [API Patterns](./API_PATTERNS.md). A new permission or host needs an ADR, and a new host also an amendment of CONSTITUTION-20.

## 4. Secrets

- Never commit secrets, keys, or tokens (CONSTITUTION-09). The tests need none: the token there is the text `test-token`.
- Samples that look like tokens are put together at run time, so that scanners do not find them in the files.
- **Pre-commit:** `scripts/scan-secrets.mjs --changed` blocks obvious patterns. Enable it once with `git config core.hooksPath .husky`.
- **CI:** `audit-secrets` scans all tracked files. Enable the platform's push protection and secret scanning as well.

### If a secret leaks

1. Revoke and rotate it **first**.
2. Assess exposure: what could the key do, and for how long?
3. Remove it from history and ask collaborators to clone again. This does not undo exposure; rotation does.
4. Add a guard so it cannot recur.

## 5. Dependencies

- No runtime dependencies (CONSTITUTION-22). A unit test checks this.
- Development tools: lockfile committed, CI installs frozen, exact versions in `package.json`.
- `security-audit` runs on every PR that touches the manifests, and weekly. High and critical findings block merge.

### Pinned higher than a tool asks for

`c8` measures coverage and still brings in versions of `glob` and `minimatch` with known faults. `pnpm.overrides` in `package.json` replaces them. Take the lines out when a new `c8` no longer needs them: remove them, run `pnpm install` and then `pnpm audit`.

### Accepted dependency advisories

An advisory with no available patch may be accepted temporarily. Record every acceptance here; undocumented ignores are not allowed.

| Advisory | Package / path | Why accepted | Mitigation | Review by |
| -------- | -------------- | ------------ | ---------- | --------- |
| _none_   |                |              |            |           |

## 6. CI/CD hardening

- `permissions: contents: read` at the top of every workflow, more only for the job that needs it.
- Never interpolate untrusted values into `run:` scripts; pass them through `env:`.
- Pin actions from elsewhere to a commit SHA, with the version in a comment.
- `Keep the answers` (`ku-cards-save.yml`) has `contents: write`. It checks out `main`, which is merged code, and nothing else.
- The `known-unknowns` job checks out the **base** branch, so that a pull request is judged by the gate it wants to change, not by its own version of it.

## 7. For AI contributors

AI agents follow the same rules plus: never bypass a control to make a test pass, never paste secrets into prompts or commits, and flag any change to `src/domain/text.mjs`, `src/infra/` or `.github/` for human review.

## 8. Supported versions

| Version        | Supported |
| -------------- | --------- |
| Latest release | Yes |
| Older releases | No — upgrade |

## Related

[`SECURITY.md`](../SECURITY.md) · [Forbidden Patterns](./FORBIDDEN_PATTERNS.md) · [SPEC-0006](./specs/0006-untrusted-input-and-failing-closed/spec.md) · [Deployment](./DEPLOYMENT.md)
