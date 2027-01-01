# API Patterns

The gate has no endpoints. It is a client of the GitHub API, and this page is about being a good one. The template's page on writing endpoints was replaced ([ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md)).

## 1. One client

All requests go through `createApi` in [`src/infra/github.mjs`](../src/infra/github.mjs). It sends them to `GITHUB_API_URL` and nowhere else (CONSTITUTION-20). No other module calls `fetch`.

| Request | Why | Permission |
| --- | --- | --- |
| `GET /repos/{repo}/git/ref/heads/{branch}` | Where the base branch is now. The commit in the event stays behind | `contents: read` |
| `GET /repos/{repo}/contents/{path}?ref=` | Settings, `.env.example`, files without a usable patch | `contents: read` |
| `GET /repos/{repo}/compare/{base}...{head}` | The commit where the change began, if a file has no usable patch | `contents: read` |
| `GET /repos/{repo}/pulls/{n}/files` | The diff | `pull-requests: read` |
| `GET /repos/{repo}/pulls/{n}` | The pull request as it is now. A check that runs again gets the event of back then | `pull-requests: read` |
| `GET /repos/{repo}/issues/{n}/comments` | The answers, and the comment from last time | `pull-requests: read` |
| `GET /repos/{repo}/collaborators/{login}/permission` | Whether an account that is neither the author nor a bot may answer | `contents: read` |
| GraphQL: the notes, and the files in a folder | To compare an answer with the ledger, if there is one | `contents: read` |
| `POST`, `PATCH` a comment | To write it | `pull-requests: write` |
| GraphQL: `minimizeComment` | To fold a comment whose answers are on the cards | `pull-requests: write` |

Only the action that reads the answers sends these, from [`src/infra/runs.mjs`](../src/infra/runs.mjs), besides all of the above. It runs in a workflow of its own with `contents: read`, `pull-requests: write` and `actions: write` ([ADR-0016](./adr/0016-answers-in-one-comment.md)).

| Request | Why | Permission |
| --- | --- | --- |
| `GET /repos/{repo}/actions/workflows/{file}/runs?head_sha=` | The last run of the check, and what it said | `actions: read` |
| `POST /repos/{repo}/actions/runs/{id}/rerun-failed-jobs` | When every card is answered now | `actions: write` |
| `POST /repos/{repo}/actions/runs/{id}/rerun` | When something is open again | `actions: write` |

Only the action that keeps the answers after a merge sends these, from [`src/infra/store.mjs`](../src/infra/store.mjs), besides those that read the settings and the comments. It runs in a workflow of its own with `contents: write` and `pull-requests: read` ([ADR-0018](./adr/0018-the-ledger-as-git-notes.md)).

| Request | Why | Permission |
| --- | --- | --- |
| GraphQL: `associatedPullRequests` of the new commits, or one `pullRequest` | Which pull requests were merged, and with which commit | `pull-requests: read` |
| `GET /repos/{repo}/git/ref/notes/ku-cards`, `GET /repos/{repo}/git/commits/{sha}` | The newest note | `contents: read` |
| `POST /repos/{repo}/git/trees`, `POST /repos/{repo}/git/commits` | The next note, on top of that one | `contents: write` |
| `POST /repos/{repo}/git/refs`, `PATCH /repos/{repo}/git/refs/notes/ku-cards` | To make it the newest. Never forced | `contents: write` |

A new request needs a row here, and an ADR if it needs another permission.

## 2. Rules

- **Check every response** with a parser before using it. An odd answer is an error, not an empty list.
- **Read all pages,** and compare the total with what GitHub says it should be.
- **Set a timeout:** 20 seconds for each try.
- **Try again** up to three times when nobody answers, on 5xx, and on rate limits. Wait as long as `retry-after` says, 30 seconds at most.
- **Never repeat a `POST`** that changes something. It could leave two comments. A GraphQL question changes nothing and may be asked again.
- **Somebody else may be faster.** Two runs that keep answers at the same moment write on top of the same note. Look at how things are now, try, and start again when GitHub says that there is a newer one. Never force.
- **Errors carry the status** (`ApiError.status`, 0 when nobody answered), so that callers can tell "no such file" from "could not read".
- **Encode paths.** File names can contain anything.
- **Reading fails closed, writing does not matter.** If the diff cannot be read, the check does not pass. If the comment cannot be written, the result stays the same and the job summary has the text.

## 3. Testing

- `test/unit/github.test.mjs` gives the client one answer after another and checks what it does.
- `test/support/fake-github.mjs` is a small server with the same routes. The end-to-end tests run the real entry point against it.
- `test/support/fake-repository.mjs` is a repository in memory with commits, notes and pull requests. The unit tests run several savers in it at once, in many orders.
- None of them is GitHub. A new kind of request has to be tried on a real pull request before a release.

## Related

[Error Handling](./ERROR_HANDLING.md) · [Security Practices](./SECURITY_POLICY.md) · [Testing](./TESTING.md)
