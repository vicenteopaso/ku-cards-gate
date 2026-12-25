# Plan: SPEC-0005 Settings and modes

| Field  | Value |
| ------ | ----- |
| Spec   | [spec.md](./spec.md) |
| ADR    | ADR-0008 |
| Status | draft: Tier 2 needs the owner's approval |

## 1. Approach

Settings are JSON in `.github/ku-cards.json`, read through the API at the base commit of the pull request, and parsed by `src/domain/config.mjs`. `mode` is an input of the action and not a setting, so that trying the gate takes one line in the workflow. Decision: [ADR-0008](../../adr/0008-read-through-the-api.md).

## 2. Constitution check

| Invariant group | Complies? | Notes |
| --------------- | --------- | ----- |
| Governance (01–03, 16–18) | Yes | Approval by the owner is still open (CONSTITUTION-17) |
| Architecture (04–07) | Yes | Layers are enforced by lint |
| Security (08–11) | Yes | |
| Quality (12–15) | Yes | 15 is retired |
| The gate (19–22) | Yes | |

## 3. Design

- **Layers touched:** domain (`config.mjs`), app (`gate.mjs`), infra (`runner.mjs` reads the inputs)
- **Data model and contracts:** `schema/ku-cards.schema.json` describes the file for editors. A unit test compares it with the code.

## 4. Testing strategy

| Requirement | Unit | E2E |
| ----------- | ---- | --- |
@@TABLE@@

## 5. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| A mistake in the settings blocks every pull request | Low | High | The message names the mistake. `advise` mode stays green. |
| Someone relaxes the mode in the workflow within a pull request | Medium | Medium | The comment points it out. Code owners review `.github/`. |

## 6. Rollout and rollback

Part of the first release. Revert the settings file on the base branch. The next run uses it.

## 7. Documentation to update

- [x] Reference docs, `sdd.yaml`, README
