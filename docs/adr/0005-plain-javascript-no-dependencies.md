# ADR-0005: Plain JavaScript, no runtime dependencies, no bundle

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Proposed                               |
| **Date**       | 2026-12-24                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Architecture, supply chain             |
| **Related**    | ADR-0004, CONSTITUTION-22              |

## Context and problem statement

The action gets a token that can write to pull requests. People should be able to check what it does before they give it one. Most JavaScript actions ship a bundle of several megabytes that nobody reads and that may not match its source. The template defaults to TypeScript, Zod and a build.

## Decision drivers

- What you review is what runs.
- No package can reach users through this action.
- The type safety and the checks of the template, as far as they do not need a build.

## Considered options

1. **ES modules that run as they are, checked by TypeScript**
2. TypeScript with a committed bundle
3. TypeScript run directly by Node, which strips the types

## Decision

**Chosen option:** 1.

- `runs.using` is `node24`. GitHub removed Node 20 from its runners in September 2026.
- No runtime dependencies. Development dependencies are fine: pnpm, ESLint, Prettier, TypeScript and c8 never reach a user.
- Types are JSDoc comments and one file of shared shapes, `types/index.d.ts`. `tsc` checks them in strict mode.
- Outside input is checked by small hand-written parsers in `src/domain/event.mjs` and `src/domain/config.mjs`. They take the place of Zod.
- Settings are JSON, because Node reads that without a library.

### Consequences

**Positive**

- `git clone` is all it takes to audit the action. It is about 2,000 lines.
- Nothing to rebuild before a release, and no bundle that can differ from the source.

**Negative**

- JSDoc types are wordier than TypeScript.
- A small API client, a glob matcher and the parsers had to be written and tested here.
- JSON has no comments. There is a schema for editors instead.

## Validation

- A unit test fails if a module in `src/` imports anything but Node modules and its own files, or if `package.json` lists a runtime dependency.

## Pros and cons of the options

### 1. Checked JavaScript

- Good: one version of the code. Bad: wordy types.

### 2. TypeScript with a bundle

- Good: familiar. Bad: reviewers read one file and users run another.

### 3. TypeScript with type stripping

- Good: short types, no build. Bad: depends on what the Node version of the runner supports. Worth another look later.

## References

- [Node 20 is no longer available in GitHub Actions](https://github.blog/changelog/2026-09-23-node-20-is-no-longer-available-in-github-actions/)
