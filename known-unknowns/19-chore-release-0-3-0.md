# 19: chore: release 0.3.0

The answers of [pull request 19](https://github.com/vicenteopaso/ku-cards-gate/pull/19).

### KU-14: What did you assume and never check?

That the tag `v0.3.0` follows this merge soon. Until it exists, the templates on `main` point to a version that nobody can fetch.

Follow-up: none, the owner tags right after the merge, as with 0.2.0.

### KU-20: Which part are you least sure of?

The setup for GitLab. Its job now fetches the description of the merge request with the token of the job, and that has never run on a real GitLab project. The rest of this release ran on the real GitHub.

Follow-up: open. A test needs a project on GitLab, and the owner decides whether to make one.

### KU-24: What does this make slower, larger or harder?

Moving from 0.2.0 takes more than a new number. Somebody has to correct settings that do nothing before the upgrade, and a repository with a ledger needs a second workflow that may write. Where the default branch takes no direct commits, there is one more pull request to merge now and then.

Follow-up: none, the changelog lists the steps under "Before you upgrade".
