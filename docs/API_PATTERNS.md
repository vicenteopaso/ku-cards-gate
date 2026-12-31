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

A new request needs a row here, and an ADR if it needs another permission.

## 2. Rules

- **Check every response** with a parser before using it. An odd answer is an error, not an empty list.
- **Read all pages,** and compare the total with what GitHub says it should be.
- **Set a timeout:** 20 seconds for each try.
- **Try again** up to three times when nobody answers, on 5xx, and on rate limits. Wait as long as `retry-after` says, 30 seconds at most.
- **Never repeat a `POST`.** It could leave two comments.
- **Errors carry the status** (`ApiError.status`, 0 when nobody answered), so that callers can tell "no such file" from "could not read".
- **Encode paths.** File names can contain anything.
- **Reading fails closed, writing does not matter.** If the diff cannot be read, the check does not pass. If the comment cannot be written, the result stays the same and the job summary has the text.

## 3. Testing

- `test/unit/github.test.mjs` gives the client one answer after another and checks what it does.
- `test/support/fake-github.mjs` is a small server with the same routes. The end-to-end tests run the real entry point against it.
- Neither is GitHub. A new kind of request has to be tried on a real pull request before a release.

## Related

[Error Handling](./ERROR_HANDLING.md) · [Security Practices](./SECURITY_POLICY.md) · [Testing](./TESTING.md)
