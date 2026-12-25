# ADR-0004: Fit the template to a GitHub Action

|                |                                                    |
| -------------- | -------------------------------------------------- |
| **Status**     | Proposed                                           |
| **Date**       | 2026-12-24                                         |
| **Deciders**   | vicenteopaso                                       |
| **Area**       | Governance, architecture                           |
| **Related**    | ADR-0001, ADR-0002, ADR-0003, all specs            |

## Context and problem statement

This repository follows [web-app-sdd-template](https://github.com/vicenteopaso/web-app-sdd-template), which assumes a website: pages, a server, a deployment, search engines. This is a GitHub Action. It has no screens of its own, runs for a few seconds in other people's workflows, and is released as a Git tag. Copying the parts for websites as they are would leave rules that nobody can follow, and people would stop trusting the others.

## Decision drivers

- Keep the authority order, the change tiers, the traceability and the guardrails of the template.
- No rule on paper that has no meaning here.
- Someone who knows the template finds things in the same place.
- Nothing disappears without a trace.

## Considered options

1. **Keep the structure, fit the content, and record every part that does not apply**
2. Copy the template unchanged
3. Take only the parts that look useful

## Decision

**Chosen option:** 1.

**Layers.** `ui` builds the comment, `app` runs the gate, `domain` holds all rules, `infra` talks to GitHub and the runner. Folders in `src/` have the same names, and lint enforces the borders.

**Constitution.** CONSTITUTION-15 (SEO and web performance) is retired. CONSTITUTION-19 to CONSTITUTION-22 are new: never pass without a complete diff, no AI and no other hosts, never claim that an answer is true, no runtime dependencies. No optional invariant is adopted.

**Not applicable, and what happened to it:**

| Part of the template | Here |
| --- | --- |
| Lighthouse workflow, `lighthouserc.json`, the `lighthouse` check | Left out. There is no page to measure. |
| `deploy.yml` | Left out. A release is a tag, see [Deployment](../DEPLOYMENT.md). |
| `dev`, `build` and `test:visual` commands | Left out. The action runs from source, and GitHub renders the comment. |
| Component tests, Playwright, axe | Replaced. End-to-end tests run the real entry point. Accessibility tests check the structure of the comment. |
| [SEO guide](../SEO_GUIDE.md) | Kept as a page that says it does not apply. |
| [Design system](../DESIGN_SYSTEM.md), [accessibility](../ACCESSIBILITY.md), [component docs](../components/README.md) | Kept and rewritten for the one thing people see: the comment. |
| [API patterns](../API_PATTERNS.md) | Kept and rewritten. The gate has no endpoints. It is a client of the GitHub API. |
| [Forbidden patterns](../FORBIDDEN_PATTERNS.md) | All IDs kept. Those about React, the DOM and pages are marked `[NOT APPLICABLE]`. |

**Added:** the `known-unknowns` check. The repository runs its own gate on its own pull requests.

### Consequences

**Positive**

- One way of working across Vicente's repositories.
- Every requirement has an ID that a test cites.

**Negative**

- Much more documentation than code for an action of this size, and it has to stay true.
- Improvements to the template have to be brought over by hand.

**Neutral / to monitor**

- The specs were written after the first version of the code. The template calls that an anti-pattern. They are marked `draft` until the owner has read them.

## Validation

- `scripts/check-sdd-refs.mjs` and the schema check pass.
- A test fails when a requirement has no test, or a test cites a requirement that does not exist.

## Pros and cons of the options

### 1. Keep, fit, record

- Good: honest, and easy to compare with the template.
- Bad: takes the longest.

### 2. Copy unchanged

- Good: quick.
- Bad: rules about pages and headers that nobody can follow.

### 3. Pick parts

- Good: small.
- Bad: nobody knows what is missing, or why.

## References

- [SDD Guide](../SDD_GUIDE.md) · [Constitution](../CONSTITUTION.md)
