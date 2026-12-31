# 20: docs: what the first installation with the prompt showed

The answers of [pull request 20](https://github.com/vicenteopaso/ku-cards-gate/pull/20).

### KU-14: What did you assume and never check?

That another agent reads the prompt the way I did. The agent that wrote the last version also ran it, so it knew what was meant. The test repository was small, private and on GitHub.

Follow-up: none, the prompt asks every agent to report a step that was wrong or unclear.

### KU-15: Which test would fail if you were wrong, and did you run it?

`REQ-0009-01` to `REQ-0009-09` in `install-prompt.test.mjs` pass. None of them reads the sentence about 403, so a mistake in it would go through. I saw both 403 answers in the test repository, and it did take the direct commit.

Follow-up: none, a test could only repeat the sentence.

### KU-19: What would you change with one more day?

I would run the prompt with two other agents and in a repository that already has a `CLAUDE.md` and a protected branch. The one I used had neither.

Follow-up: open. The owner decides whether that is worth it before others report.
