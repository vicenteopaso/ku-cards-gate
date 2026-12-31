# 17: docs: instructions and install prompt for answers in the pull request

The answers of [pull request 17](https://github.com/vicenteopaso/ku-cards-gate/pull/17).

### KU-14: What did you assume and never check?

That an agent follows the new prompt from start to finish. The tests run its Git commands and its settings check, and compare its questions and permissions with the real files. No agent has installed the gate with it. It cannot work before the next release either: it clones `v0.2.0`, and that version has no `ku-cards-save.yml`.

Follow-up: open. After the release, somebody should run it once in an empty repository. The owner decides who.

### KU-22: Which input would break this?

A clone whose remote is not called `origin`, such as a fork with `upstream`. I found that with this question, and step 4 now asks for the real names. What can still break it: a GitHub server of a company that answers the question about rulesets with other words. Then the agent says that it could not find out, and `block` may be offered where it stops nothing.

Follow-up: none, the prompt keeps `advise` as the default, and a wrong guess costs a red cross that stops nothing.

### KU-26: What is only half finished?

Two things wait for the release. The prompt names `v0.2.0` until then, and the site shows the old prompt in English and Spanish.

Follow-up: none, the release raises the version here, and the change on the site comes right after it.

### KU-09: What did you delete, and how do you know nobody needs it?

`ON_GITHUB` and `ELSEWHERE` in `scripts/generate.mjs`. They held the sentences that differed between the two variants of `ku-cards.md`. A search of the repository finds them only in that script and in `followup.test.mjs`, which this change adapts. The script is a development tool and nobody installs it.

`templates/CLAUDE.md` is gone too. Only the README linked to it, and the site does not. A link to it from elsewhere breaks on `main` and still works at the tag `v0.2.0`.
