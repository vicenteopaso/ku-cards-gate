# Deployment

There is nothing to host. Users refer to a tag or a commit of this repository, and GitHub downloads it for each run. "Deploying" means moving `main` forward and setting a tag. The template's deploy workflow was left out ([ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md)).

## 1. How a version reaches users

```mermaid
flowchart LR
  PR[Pull request] --> CI[Required checks]
  CI --> RV[Review]
  RV --> M[Merge to main]
  M --> T[Tag vX.Y.Z]
  T --> U[Users change the version in their workflow]
```

- Nothing changes for users until they change their workflow. That is on purpose: a stricter rule can turn a green check red.
- **Tags never move.** There is no `v0` or `latest` tag that follows releases. People who pin a commit are safest, and Dependabot can keep that pin current.
- The files at the tag are what runs. There is no build ([ADR-0005](./adr/0005-plain-javascript-no-dependencies.md)).

## 2. Workflows

| Workflow | Trigger | Does |
| --- | --- | --- |
| `ci.yml` | PR, push, tag | Governance checks, lint, types, tests, coverage, generated files |
| `ku-cards.yml` | PR | This gate, from the base branch, on its own pull requests |
| `ku-cards-answers.yml` | Comment on a PR | Puts answers on their cards, and runs `ku-cards.yml` again when its result changes |
| `ku-cards-save.yml` | push `main`, by hand | Keeps the answers of a merged PR as a Git note |
| `pr-checks.yml` | PR | Title, sections and ADR link of the pull request |
| `codeql.yml` | PR, weekly | Static security analysis |
| `security-audit.yml` | Manifest change, weekly | Audit of the development tools |
| `release-drafter.yml` | push `main` | Drafts release notes from labels |
| `sync-labels.yml` | Labels change | Creates the labels in GitHub |

## 3. Set up on GitHub (by hand; not stored in git)

On `main`:

- [ ] Require a pull request and at least one approving review
- [ ] Require review from code owners
- [ ] Require the status checks listed in `sdd.yaml` (`devex.ci.required-checks`), with branches up to date
- [ ] Restrict force pushes and deletions; do not allow bypass for admins
- [ ] Require linear history or squash merging

In the settings of the repository:

- [ ] Enable **private vulnerability reporting**. [`SECURITY.md`](../SECURITY.md) and the [code of conduct](../CODE_OF_CONDUCT.md) send people there.
- [ ] Enable secret scanning and push protection, Dependabot alerts, and code scanning
- [ ] Protect tags that start with `v` against changes and deletion

Before the first release:

- [ ] Publish [ku-cards](https://github.com/vicenteopaso/ku-cards) and its tag `v0.1.0`. The pictures and links in the comment point there.
- [ ] Try the action on a real pull request, one from a branch and one from a fork

## 4. When a release is bad

1. Tell users in the release notes to go back to the previous tag. Going back is one line in their workflow.
2. Fix, add a regression test, release a patch version.
3. Never move or delete the bad tag. Mark its release as such.

## Related

[Release Process](./RELEASE_PROCESS.md) · [Configuration](./CONFIGURATION.md) · [Observability](./OBSERVABILITY.md) · [Security Practices](./SECURITY_POLICY.md)
