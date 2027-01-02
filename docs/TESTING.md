# Testing Guide

How we prove behavior. Tests are the executable half of the spec: every requirement in `docs/specs/` is verified by at least one test that cites its ID, and a test checks that this stays so.

## 1. Principles

1. **Test behavior, not implementation.** Assert what a user, a reviewer or GitHub observes.
2. **Fast feedback first.** Most tests are unit tests that run in milliseconds.
3. **Deterministic.** No fixed sleeps, real network calls, wall-clock time, or randomness. Random input comes from a seed, so a failure can be repeated. One job, `test-github`, does call the real GitHub, because that is what it tests.
4. **Tests are code.** Review them, keep them readable, refactor them.
5. **Never skip or weaken a test to merge** (CONSTITUTION-13). Our own gate asks about it (KU-04).

## 2. The levels

| Level | Tool | Scope | Folder |
| --- | --- | --- | --- |
| Unit | Node's test runner | One rule or module, with short patches as input | `test/unit/` |
| End-to-end | Node's test runner | The real entry points of the three actions, each in its own process, with the environment the runner gives it, against a local stand-in for GitHub | `test/e2e/` |
| Properties | Node's test runner | What must hold for any text and any change, tried with thousands of random ones | `test/unit/properties.test.mjs` |
| Accessibility | Node's test runner | Structure of the comment | `test/a11y/` |
| Real GitHub | GitHub Actions | The action as the pull request leaves it reads that pull request through the real API, and the command must come to the same verdict with Git. A pull request that changes `.github/ku-cards.json` is read but not compared, because the action still uses the old settings. One that the settings skip for its author or a label, such as Dependabot's, only has to be skipped | job `test-github`, `scripts/compare-readers.mjs` |
| Governance scripts | Node's test runner | The checks from the template, and the script above | `scripts/__tests__/` |

Not applicable here: component tests, browser tests and visual tests ([ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md)).

**What no test here can show:** how GitHub renders the comment, whether it turns some text into a mention after all, how the action writes that comment on the real GitHub, whether an answer there starts the check again, and whether the setups for other pipelines work inside those tools. The first four can be seen on any pull request of this repository. The last one needs somebody who uses the tool.

## 3. What to test

| Change | Required tests |
| --- | --- |
| A detector | One line that triggers it, and **one lookalike that must not** |
| A way to write an answer | The form itself, and that nothing else starts to count |
| A rule for judging | Answered, open, and the message |
| The comment | What it says, that hostile text stays text, `pnpm generate` |
| Text that is shown somewhere new | The way it is made safe, in the property tests |
| A request to GitHub | Success, refusal, odd answer, no answer |
| An input or setting | Default, each value, a mistake |
| Bug fix | A regression test that fails before the fix and passes after |
| Refactor | Existing tests pass unmodified (that is the point) |

## 4. Coverage

Thresholds are declared in `sdd.yaml` (`devex.ci.coverage-thresholds`) and enforced by c8 through `.c8rc.json`: lines 90, statements 90, functions 90, branches 85. The end-to-end tests count too, because c8 follows the processes they start.

- Coverage measures what ran, not what was verified. Reviewers judge assertion quality.
- Do not add assertion-free tests to move the number ([FP-21](./FORBIDDEN_PATTERNS.md)).
- `scripts/check-pr-tests.mjs` additionally requires that PRs changing `src/` also change tests.

## 5. Conventions

- Name tests by behavior and cite requirements: `test("REQ-0001-02: a bullet ends where the list ends", …)`.
- `file(path, patch)` in `test/support/helpers.mjs` makes a changed file from a few lines that start with `+`, `-` or a space.
- `fakeGitHub(options)` and `runAction(api, event)` in `test/support/fake-github.mjs` run the whole action. Use `answer` to make a request fail.
- Samples that look like secrets are put together at run time.

### Unit test

```js
test("REQ-0002-07: a new version is not a new dependency", () => {
  const files = [file("package.json", ` "dependencies": {\n-    "react": "18"\n+    "react": "19"\n }`)];
  assert.deepEqual(names(dependency(files)), []);
});
```

### End-to-end test

```js
test("REQ-0004-05: a missing answer turns the check red and names the card", async () => {
  const r = await scene({ files: [manifest] }, { body: "" });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /KU-01 New dependency: The diff adds date-fns/);
});
```

## 6. Commands

```bash
pnpm test            # unit
pnpm test:e2e        # end-to-end
pnpm test:a11y       # accessibility
pnpm coverage        # all of them, with thresholds
pnpm verify          # everything
node --test --test-name-pattern="REQ-0002-05" "test/**/*.test.mjs"   # one requirement
```

## 7. Flaky tests

A flaky test is a bug. Two tests measure time on hostile input. Their limits are far above what they need, so a failure means that a pattern got slow, not that the machine was busy.

## 8. CI integration

| Job | Runs |
| --- | --- |
| `verify` | lint, types, all tests with coverage, generated files |
| `test-e2e` | the end-to-end tests by themselves, so that a failure is easy to see |
| `test-a11y` | the accessibility tests by themselves |
| `test-github` | this version of the action on the real GitHub, with a token that can only read |
| `test-coverage-check` | PR must change tests when it changes `src/` |
| `sdd-check` | the tests of the governance scripts |

## Related

[Constitution](./CONSTITUTION.md) · [Forbidden Patterns](./FORBIDDEN_PATTERNS.md) · [Review Checklist](./REVIEW_CHECKLIST.md) · [Detection](./DETECTION.md)
