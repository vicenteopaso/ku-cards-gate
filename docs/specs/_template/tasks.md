# Tasks: SPEC-NNNN Short Title

Ordered, small, independently verifiable. Each task names the requirement it serves, the tests that prove it, and a done-condition. Check a box only when the done-condition holds.

Legend: `[P]` can run in parallel with its neighbours.

## Rules

- [ ] T-01 Implement … in the domain layer _(REQ-NNNN-01)_
  - Tests: unit, including a lookalike that must not trigger
  - Done when: `pnpm test` and `pnpm typecheck` pass

## Input and output

- [ ] T-02 Check the new input at the boundary _(REQ-NNNN-02)_
  - Tests: accepted, refused with a message, left out
  - Done when: the default changes nothing for existing users
- [ ] T-03 [P] Say it in the comment _(REQ-NNNN-03)_
  - Tests: unit for the words, a11y for the structure
  - Done when: `pnpm generate` is run and the samples have been read

## Verification and close

- [ ] T-04 End-to-end test of the way a run ends _(AC-NNNN-01…)_
- [ ] T-05 Update docs and `sdd.yaml` as listed in the plan
- [ ] T-06 Set spec status to `implemented` and update `docs/specs/README.md`
- [ ] T-07 File follow-up issues for anything deferred
