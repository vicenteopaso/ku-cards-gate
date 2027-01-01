# Error Handling

How the gate fails. Implements CONSTITUTION-11 and CONSTITUTION-19: nothing fails silently, the comment stays free of internals, and a diff that was not read never passes.

## 1. Philosophy

1. **Say what happened and what to do.** "There is a mistake in .github/ku-cards.json: cards has "KU-99", which is not a card" beats "Invalid configuration".
2. **Fail closed when reading, carry on when writing.**
3. **An unexpected error is a bug.** Its details go to the log, not to the comment, which may be public.
4. **An ignored error needs a comment** that says why ignoring it is safe.

## 2. What can go wrong

| Situation | Class | Result | Comment |
| --- | --- | --- | --- |
| Wrong input, no token, event that makes no sense | `Error`, `InputError` | exit 1, also in `advise` mode | none |
| Event without a pull request | | `error`, exit 1 | none |
| Mistake in the settings | `ConfigError` → `NotChecked` | `error` | names the mistake |
| The pull request, its comments, the settings or the diff could not be read | `ApiError` → `NotChecked` | `error` | says what could not be read |
| A file nobody could read | `NotChecked` | `error` | names up to five files |
| Unexpected error | any | `error` | says that the log has more |
| Comment could not be posted | `ApiError` | unchanged | job summary instead |
| A comment with answers could not be folded | `ApiError` | unchanged | the log says so |
| Card open, also when the wrong one has answered it | | `fail`, or `advise` in advise mode | the open cards, with what is missing |
| Answer calls for action, nobody deals with it | | unchanged. With `"followUps": "block"` like an open card | at the top, with what to do |
| The command cannot read `--description-file` | `NotChecked` | `error` | in the log and the report |

The action that reads the answers updates that same comment. What can go wrong besides is in its own log:

| Situation | Result |
| --- | --- |
| The comment is not on an open pull request | exit 0, and why |
| Cards are open | exit 0: the check itself says what is wrong |
| The check is still running | waits for it, four minutes at most, then exit 1 |
| The check waits for an approval | exit 0. It reads the answers when it runs |
| No run of the check, no permission to start it again, or a run older than 30 days | exit 1, with what GitHub said and what to do |

The action that keeps the answers after a merge has no comment. It says each of these in its log:

| Situation | Result |
| --- | --- |
| Another note was written in between | tried again, up to 12 times |
| The commit has a note already | exit 0, and the note stays as it is |
| No permission, or a secret in an answer | exit 1, with what to do. The answers of other pull requests in the same push are still kept |
| Nothing to keep: no ledger, no pull request, no answers | exit 0, and why |

`error` fails the check in `block` mode and warns in `advise` mode. It is never reported as `pass`.

## 3. Where errors are handled

- `src/domain` throws and never logs.
- `src/infra/github.mjs` tries again where that helps, then throws `ApiError`.
- `src/app/gate.mjs` turns what it expects into `NotChecked` and catches everything else in one place.
- `src/app/answer.mjs` leaves the verdict to the gate, and fails only when the check could not be brought up to date.
- `src/app/save.mjs` does the same for each merged pull request on its own, so that one that fails does not stop the others.
- `src/main.mjs`, `src/answer.mjs` and `src/save.mjs` catch what happens before the run can start.
- `src/infra/runner.mjs` is the only module that prints. It goes through `command()` in `src/domain/text.mjs`, so that no text can start a workflow command.

## 4. Messages

| Do | Don't |
| --- | --- |
| "The diff adds p-retry, and the answer does not name it." | "Validation failed for KU-01" |
| Name the file, the card or the setting | Print a value from the diff |
| One line for each open card | One long line, or a stack trace |

## 5. Testing

Each row in the tables above has a test. See `gate.test.mjs`, `answer.test.mjs` and `save.test.mjs`, in `test/e2e/` and in `test/unit/`, and `test/unit/github.test.mjs`.

## Related

[API Patterns](./API_PATTERNS.md) · [Observability](./OBSERVABILITY.md) · [Forbidden Patterns](./FORBIDDEN_PATTERNS.md)
