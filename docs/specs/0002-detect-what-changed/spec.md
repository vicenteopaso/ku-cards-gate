# SPEC-0002: Detect what the diff contains

| Field      | Value |
| ---------- | ----- |
| Status     | implemented |
| Tier       | 1 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-24 |
| Related    | ADR-0006, ADR-0010 |

> Written after the first version of the code, to put its intent on record ([ADR-0004](../../adr/0004-fit-the-template-to-a-github-action.md)).

## 1. Problem

Thirteen cards are only worth asking when the change contains the thing they are about. Asking all of them every time turns the answers into a ritual. Asking on a false alarm costs trust each time.

## 2. Goals and non-goals

**Goals**

- Recognise the thirteen triggers in the common ecosystems
- Say what was found and where, so that the author knows what to name
- Prefer a missed case to a false alarm

**Non-goals** (deliberately out of scope)

- Parsing or running code
- Looking at files that did not change
- Complete coverage: [Detection](../../DETECTION.md) lists what is missed

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a reviewer, I want to know that a pull request adds a dependency even if its description does not say so. |
| US-02 | P1 | As an author, I want no questions about a renamed test or a new version of an old package. |

## 4. Requirements

- REQ-0002-01: A new dependency MUST be detected in the manifests of npm, Python, Go, Rust, Ruby, Java and .NET, and in the `uses:` lines of workflows.
- REQ-0002-02: A data change MUST be detected in migration folders, in SQL that changes a table, and in schema files that come without a migration.
- REQ-0002-03: A call to a new host MUST be detected in code and settings, and so MUST a new client library of a known service.
- REQ-0002-04: A silenced test MUST be detected: skipped, removed, without its checks, or allowed to fail in CI.
- REQ-0002-05: Wider access MUST be detected in workflow permissions, cloud and cluster roles, SQL grants, storage rules and code owners.
- REQ-0002-06: A newly read environment variable or secret MUST be detected by name. A name that the base branch lists in `.env.example` is not new.
- REQ-0002-07: Lookalikes MUST NOT trigger: new versions, moved or renamed things, comments, documentation, local packages, read-only permissions, platform variables.
- REQ-0002-08: A finding MUST carry a name, a file and the words that count as naming it. It MUST NOT carry a value that may be secret.
- REQ-0002-09: The gate MUST recognise the plain cases in which the diff contradicts a bare "nothing": a new comment that admits a guess, and files or statements that nobody asks for.
- REQ-0002-10: Detection MUST stay quick on hostile lines.
- REQ-0002-11: A changed interface MUST be detected when something is removed from, or different in, an API description, a schema or the entry points of a package. What is only added has no users yet and MUST NOT count.
- REQ-0002-12: A weaker pipeline MUST be detected: a check, hook or trigger that goes away or gets a condition, a lower threshold, a rule that is turned off. Of the jobs that another job waits for, only those that are gone MUST count. A line that REQ-0002-04 or REQ-0002-05 already found MUST NOT be asked about twice.
- REQ-0002-13: Deleted code MUST be detected: a source file, or a name that other code could use. Moves and renames MUST NOT count.
- REQ-0002-14: A swallowed error MUST be detected: caught and dropped, caught and only logged, or a command whose failure is ignored.
- REQ-0002-15: A new or changed limit MUST be detected: timeouts, retries, sizes of batches, pages and pools, concurrency, rate limits, memory and replicas.
- REQ-0002-16: A feature flag that is new to the diff MUST be detected, by the common libraries and by names that say so.
- REQ-0002-17: Borrowed code MUST be detected: new vendored or minified files, a licence header with another name than the repository's own, and a comment that says where code was copied from.

## 5. Acceptance criteria

- AC-0002-01 (REQ-0002-01): Given a diff that adds `"date-fns": "^4.1.0"` to `dependencies`, when it is read, then the dependency trigger finds `date-fns`.
- AC-0002-02 (REQ-0002-02): Given `add_column :orders, :status` in `db/migrate/`, when it is read, then the data trigger finds `orders`.
- AC-0002-03 (REQ-0002-03): Given an added `fetch("https://api.stripe.com/v1/charges")`, when it is read, then the service trigger finds `api.stripe.com`.
- AC-0002-04 (REQ-0002-04): Given `it("adds tax"` that becomes `it.skip("adds tax"`, when it is read, then the test trigger finds "adds tax".
- AC-0002-05 (REQ-0002-05): Given `contents: write` added to a workflow, when it is read, then the permission trigger finds `contents: write`.
- AC-0002-06 (REQ-0002-06): Given an added `process.env.PAYMENTS_KEY`, when it is read, then the env trigger finds `PAYMENTS_KEY`.
- AC-0002-07 (REQ-0002-07): Given a dependency whose version changes from 18 to 19, when it is read, then nothing is found.
- AC-0002-08 (REQ-0002-08): Given `DB_PASSWORD=correct-horse` in a committed `.env`, when it is read, then the finding holds `DB_PASSWORD` and not the value.
- AC-0002-09 (REQ-0002-09): Given a new comment `// assuming the API returns UTC`, when KU-14 is judged, then a bare "nothing" is contradicted.
- AC-0002-10 (REQ-0002-10): Given 18 files full of repeated special characters, when they are read, then it takes less than 4 seconds.
- AC-0002-11 (REQ-0002-11): Given a field that goes away in `openapi.yaml`, when it is read, then the interface trigger finds the file, and an answer may name the field.
- AC-0002-12 (REQ-0002-12): Given a workflow that loses `npm run e2e`, when it is read, then the pipeline trigger finds the workflow. Given a new version of an action, or `needs: [a, c]` that becomes `needs: [a, b, c]`, then it finds nothing.
- AC-0002-13 (REQ-0002-13): Given a removed `export function legacyExport`, when it is read, then the deletion trigger finds `legacyExport`, unless another file in the diff has it.
- AC-0002-14 (REQ-0002-14): Given an added `catch (e) {}` around `sendReceipt(order)`, when it is read, then the swallowed trigger finds the file, and an answer may name `sendReceipt`.
- AC-0002-15 (REQ-0002-15): Given `pageSize` that goes from 50 to 500, when it is read, then the limits trigger finds `pageSize`.
- AC-0002-16 (REQ-0002-16): Given an added `client.boolVariation("new-checkout", ctx, false)`, when it is read, then the flag trigger finds `new-checkout`.
- AC-0002-17 (REQ-0002-17): Given new files under `vendor/jsdiff/`, when the pull request is read, then the borrowed trigger finds `vendor/jsdiff`.

## 6. Cross-cutting concerns

- **Accessibility:** N/A: no output of its own.
- **Security:** File names and lines are untrusted text. Names are made safe where they are shown (SPEC-0006).
- **Privacy:** Values from the diff are not kept.
- **Performance:** See REQ-0002-10. Lines are read up to 2,000 characters.
- **Error states:** A file that cannot be read is reported as unread (SPEC-0006), not as clean.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[Detection](../../DETECTION.md) · [`src/domain/detect/`](../../../src/domain/detect/)
