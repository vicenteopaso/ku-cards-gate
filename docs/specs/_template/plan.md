# Plan: SPEC-NNNN Short Title

| Field  | Value                         |
| ------ | ----------------------------- |
| Spec   | [spec.md](./spec.md)          |
| ADR    | ADR-NNNN, or `none (Tier 1)`  |
| Status | draft                         |

## 1. Approach

The chosen design in a few paragraphs. Link the ADR for any decision with real alternatives.

## 2. Constitution check

Confirm the design against `docs/CONSTITUTION.md`. A "No" needs a justification or a redesign.

| Invariant group | Complies? | Notes |
| --------------- | --------- | ----- |
| Governance (01–03, 16–18) |    |       |
| Architecture (04–07)      |    |       |
| Security (08–11)          |    |       |
| Quality (12–15)           |    |       |

## 3. Design

- **Layers touched** (per `sdd.yaml` `standards.architecture.layers`): …
- **Files and modules:** new / changed / removed.
- **Data model and contracts:** inputs, settings, answer format, shapes in `types/index.d.ts`, API requests.
- **Control flow:** a short sequence or a Mermaid diagram.

## 4. Testing strategy

| Requirement | Unit | E2E | A11y |
| ----------- | ---- | --- | ---- |
| REQ-NNNN-01 |      |     |      |

## 5. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
|      |            |        |            |

## 6. Rollout and rollback

Which kind of version it needs, whether it can turn a green check red, how to notice trouble, and how to revert.

## 7. Documentation to update

- [ ] Reference docs: …
- [ ] `sdd.yaml` (if structure, gates, or services changed)
- [ ] `docs/DETECTION.md` (if a detector changed)
- [ ] `docs/CONFIGURATION.md` and the schema (if new inputs or settings)
- [ ] `docs/components/pull-request-comment.md` (if the comment changed)
