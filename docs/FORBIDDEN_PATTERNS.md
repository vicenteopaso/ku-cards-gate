# Forbidden Patterns

Anti-patterns and prohibited changes for human and AI contributors. Each has a stable ID (`FP-NN`) so reviews and PRs can cite it, a rationale, and the required alternative. The IDs are those of [web-app-sdd-template](https://github.com/vicenteopaso/web-app-sdd-template). Patterns about web pages are marked `[NOT APPLICABLE]` and keep their ID.

Violations should be caught by lint and CI first, review second. This document is the "why" behind those rules.

## How to use

- Reviewing: cite the ID — "FP-04: this renders unsanitized HTML".
- Authoring: if you are about to do something listed here, stop and use the alternative.
- Exceptions need an in-line justification (see [AI Guardrails §5](./AI_GUARDRAILS.md)) and, for security items, an ADR.

---

## Security

### FP-01 Never bypass security controls

```js
// ❌ "Temporarily" letting an unreadable diff pass, because it blocks someone
const { files } = await readFiles(listed, options); // unread files ignored
```

```js
// ✅ What was not read is not clean
const { files, unread } = await readFiles(listed, options);
if (unread.length) throw new NotChecked(`There is no readable diff for ${unread[0]}.`);
```

A control that blocks a legitimate flow has a root cause. Fix that, or let people use `ignore`.

### FP-02 Never hard-code secrets or leak them

```js
// ❌ A token in a test, or a value from a diff in a message
found.push({ name: `${key}=${value}` });
```

```js
// ✅ Names only
found.push({ name: key });
```

### FP-03 Never skip input validation

```js
// ❌ Trusting the payload or the API
const files = (await response.json()).map((f) => f.filename);
```

```js
// ✅ A parser at the boundary
const files = parseListedFiles(await response.json());
```

### FP-04 Never show untrusted text as it is

```js
// ❌ The author of the pull request now writes in our name
parts.push(`> ${answer}`, `<b>${file.path}</b>`);
```

```js
// ✅ One module makes text safe
parts.push(quote(answer), code(file.path));
```

Do not write a second way to escape something. Extend `src/domain/text.mjs`.

### FP-05 Never expose internal errors

```js
// ❌ Details of an unexpected error in a public comment
renderNotChecked({ deck, reason: error.stack });
```

```js
// ✅ What people can act on in the comment, details in the log
renderNotChecked({ deck, reason: "The gate itself failed. The log of the check says more." });
```

### FP-06 Never trust what a pull request says about itself

```js
// ❌ Settings or permissions taken from the pull request
const config = await api.optional(path, pr.headSha);
```

```js
// ✅ From the base branch
const config = await api.optional(path, await api.tip(pr.baseBranch));
```

Labels and authors come from the event, never from the description.

### FP-07 Never put secrets or personal data in URLs or logs

The token goes into a header. Everything printed goes through `command()`.

---

## Accessibility

### FP-08 Never break keyboard navigation

[NOT APPLICABLE] The comment has links only, and GitHub handles focus. See [ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md).

### FP-09 Never misuse ARIA

[NOT APPLICABLE] GitHub removes ARIA attributes from comments. See [ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md).

### FP-10 Never omit or fake alt text

```html
<!-- ❌ --> <img src="KU-01.png">   <img src="KU-01.png" alt="image">
<!-- ✅ --> <img src="KU-01.png" alt="Card KU-01">
```

The question stands next to the picture as text. The full description is in `cards.json`.

### FP-11 Never disable accessibility lint rules

[NOT APPLICABLE] There is no markup to lint. The tests in `test/a11y/` take that place, and they must not be weakened either. See [ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md).

### FP-12 Never remove skip links, the document title, or the viewport meta

[NOT APPLICABLE] There are no pages. See [ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md).

---

## Architecture

### FP-13 Never cross layer boundaries

```js
// ❌ A rule that asks GitHub, or an API client that writes Markdown
import { createApi } from "../infra/github.mjs"; // in src/domain
```

```js
// ✅ The app passes in what a rule needs
await readFiles(listed, { readBothSides: (f) => api.raw(f.filename, pr.headSha) });
```

### FP-14 Never create shared mutable state

```js
// ❌ let findings = []; at the top of a module
// ✅ const found = []; inside the function that returns it
```

A regular expression with the `g` flag remembers its position when used with `test` or `exec`. Use it with `matchAll` and `replace` only.

### FP-15 Never bypass centralized modules

`text.mjs` for anything shown, `event.mjs` and `config.mjs` for anything that comes in, `github.mjs` for requests, `runner.mjs` for the environment and the log.

### FP-16 Never manipulate the DOM directly in React

[NOT APPLICABLE] There is no DOM. See [ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md).

### FP-17 Never use `any` or an unchecked cast

Use `unknown` plus a check. A cast such as `/** @type {Mode} */ (mode)` is fine right after the line that checked it. See the exception template in [AI Guardrails](./AI_GUARDRAILS.md).

### FP-18 Never use the HTML-level equivalent of a framework primitive

[NOT APPLICABLE] There is no framework. See [ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md).

---

## Performance

### FP-19 Never block the main thread or ship unoptimized assets

[NOT APPLICABLE] The action serves nothing. The pictures belong to ku-cards. See [ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md).

### FP-20 Never add a runtime dependency

```js
// ❌ import { minimatch } from "minimatch";
// ✅ import { matchesAny } from "./diff.mjs";
```

CONSTITUTION-22. If something is too much to write here, it is probably too much for this action.

---

## Testing

### FP-21 Never write tests just for coverage

```js
// ❌ assert.ok(dependency(files)); — asserts nothing
```

```js
// ✅ What it finds, and what it does not
assert.deepEqual(names(dependency(files)), ["date-fns"]);
```

### FP-22 Never disable tests instead of fixing them

`test.skip`, `it.todo` as a hiding place, commented-out tests, or loosened assertions to go green. Fix the code or the test, or defer explicitly with a tracking issue linked in a comment.

### FP-23 Never use fixed sleeps in tests

```js
// ❌ await sleep(2000);
// ✅ Pass in `wait` and look at what it was asked for
const { api, waits } = client(json({}, 429, { "retry-after": "7" }), json({ changed_files: 3 }));
```

### FP-24 Never compare output that changes by itself

The samples in `examples/` contain no date, no random value and no address of a run, so they can be compared byte for byte. Keep it that way.

---

## Process

### FP-25 Never let documentation drift

A line in [Detection](./DETECTION.md) that is no longer true, a comment describing a removed behavior, or a spec that contradicts the code are defects (CONSTITUTION-16). Update docs in the same PR.

### FP-26 Never bypass hooks or gates

`git commit --no-verify`, force-pushing to protected branches, disabling a CI job, lowering a coverage threshold, or editing branch protection to merge a PR (CONSTITUTION-14).

### FP-27 Never commit secrets, local env files, or build artifacts

`.env*` (other than `.env.example`), keys, certificates, `node_modules` and coverage stay out of git. There is no build output. If a secret is committed: rotate first, then clean history.

### FP-28 Never mix unrelated changes into one PR

Feature, refactor, dependency bump, and formatting sweep are separate PRs. Mixed PRs are unreviewable and unrevertable.

### FP-29 Never present placeholder or partial work as finished

Stub implementations, invented samples in `examples/`, or an unverified fix described as done. Label WIP honestly and name what is missing.

---

## Enforcement

| Layer         | Mechanism                                                                   |
| ------------- | --------------------------------------------------------------------------- |
| Editor/lint   | ESLint (layers, environment, promises, security), Prettier                  |
| Types         | TypeScript strict on JavaScript; parsers at every boundary                  |
| Hooks         | Pre-commit secret scan                                                      |
| CI            | Tests, coverage, a11y, CodeQL, audit, PR checks, our own gate               |
| Review        | [Review Checklist](./REVIEW_CHECKLIST.md) and cited `FP-NN` IDs             |

## Adding a pattern

1. Add it here with the next free ID, the reason, a ❌ example, and a ✅ alternative.
2. Add a lint rule or CI check if it can be automated.
3. Add a line to the [Review Checklist](./REVIEW_CHECKLIST.md) if it cannot.
4. If it is an invariant, propose a Constitution amendment.

IDs are never reused. Retire a pattern by marking it `[RETIRED]`.
