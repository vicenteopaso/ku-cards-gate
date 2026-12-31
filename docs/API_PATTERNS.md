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
| `GET /repos/{repo}/pulls/{n}` | The current number of changed files, if the list does not match the event | `pull-requests: read` |
| `GET /repos/{repo}/issues/{n}/comments` | To find the comment from last time | `pull-requests: read` |
| `POST`, `PATCH` a comment | To write it | `pull-requests: write` |

Only the action that saves answers after a merge sends these, from [`src/infra/store.mjs`](../src/infra/store.mjs), besides the first two rows above. It runs in a workflow of its own with `contents: write` and `pull-requests: write` ([ADR-0014](./adr/0014-the-gate-keeps-the-answers.md)).

| Request | Why | Permission |
| --- | --- | --- |
| GraphQL: `associatedPullRequests` of the new commits, or one `pullRequest` | Which pull requests were merged, and their descriptions | `pull-requests: read` |
| `PUT /repos/{repo}/contents/{path}` | To add the file with the answers | `contents: write` |
| `POST /repos/{repo}/git/refs` | The branch for entries, if the default branch takes no commit | `contents: write` |
| `GET`, `POST /repos/{repo}/pulls` | To find or open the pull request from that branch | `pull-requests: write` |
| GraphQL: `updateRefs` | To remove that branch, only if it has not moved | `contents: write` |

A new request needs a row here, and an ADR if it needs another permission.

## 2. Rules

- **Check every response** with a parser before using it. An odd answer is an error, not an empty list.
- **Read all pages,** and compare the total with what GitHub says it should be.
- **Set a timeout:** 20 seconds for each try.
- **Try again** up to three times when nobody answers, on 5xx, and on rate limits. Wait as long as `retry-after` says, 30 seconds at most.
- **Never repeat a `POST`** that changes something. It could leave two comments. A GraphQL question changes nothing and may be asked again.
- **Somebody else may be faster.** Two runs that save at the same moment change the same branch. Look at how things are now, try, and start again when GitHub says that the branch has moved. Any other refusal is one.
- **Errors carry the status** (`ApiError.status`, 0 when nobody answered), so that callers can tell "no such file" from "could not read".
- **Encode paths.** File names can contain anything.
- **Reading fails closed, writing does not matter.** If the diff cannot be read, the check does not pass. If the comment cannot be written, the result stays the same and the job summary has the text.

## 3. Testing

- `test/unit/github.test.mjs` gives the client one answer after another and checks what it does.
- `test/support/fake-github.mjs` is a small server with the same routes. The end-to-end tests run the real entry point against it.
- `test/support/fake-repository.mjs` is a repository in memory with branches and pull requests. The unit tests run several savers in it at once, in many orders.
- None of them is GitHub. A new kind of request has to be tried on a real pull request before a release.

## Related

[Error Handling](./ERROR_HANDLING.md) · [Security Practices](./SECURITY_POLICY.md) · [Testing](./TESTING.md)
