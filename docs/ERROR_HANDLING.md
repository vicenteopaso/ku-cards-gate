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
| Settings or diff could not be read | `ApiError` → `NotChecked` | `error` | says what could not be read |
| A file nobody could read | `NotChecked` | `error` | names up to five files |
| Unexpected error | any | `error` | says that the log has more |
| Comment could not be posted | `ApiError` | unchanged | job summary instead |
| Card open | | `fail`, or `advise` in advise mode | the open cards |

`error` fails the check in `block` mode and warns in `advise` mode. It is never reported as `pass`.

## 3. Where errors are handled

- `src/domain` throws and never logs.
- `src/infra/github.mjs` tries again where that helps, then throws `ApiError`.
- `src/app/gate.mjs` turns what it expects into `NotChecked` and catches everything else in one place.
- `src/main.mjs` catches what happens before the gate can start.
- `src/infra/runner.mjs` is the only module that prints. It goes through `command()` in `src/domain/text.mjs`, so that no text can start a workflow command.

## 4. Messages

| Do | Don't |
| --- | --- |
| "The diff adds p-retry, and the answer does not name it." | "Validation failed for KU-01" |
| Name the file, the card or the setting | Print a value from the diff |
| One line for each open card | One long line, or a stack trace |

## 5. Testing

Each row in the table above has a test. See `test/e2e/gate.test.mjs`, `test/unit/github.test.mjs` and `test/unit/gate.test.mjs`.

## Related

[API Patterns](./API_PATTERNS.md) · [Observability](./OBSERVABILITY.md) · [Forbidden Patterns](./FORBIDDEN_PATTERNS.md)
