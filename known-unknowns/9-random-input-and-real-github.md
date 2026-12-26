# Random input, and every version on the real GitHub

### KU-04 Which test did you silence, and what was it checking?

None. `test.skip` in `test/unit/properties.test.mjs` is a line of text that the test gives to the gate, to see what the gate makes of it. The detector does not know that the line is inside quotes.

### KU-06 What has to be set before this runs anywhere but here?

`RESULT`, `OPEN`, `NUMBER` and `BASE`, which the job `test-github` sets for `scripts/compare-readers.mjs`. Nobody has to set anything by hand. The job has to be added to the required checks of `main` after the merge.

### KU-14 What did you assume and never check?

That the two ways of reading agree on every pull request, also on a strange one. The new job checks one pull request at a time, on the changes that we happen to make here. Settings that look at the author or the labels would give two verdicts, because the command does not know the author. This repository has no such settings.

### KU-15 Which test would fail if you were wrong, and did you run it?

I took four protections out of `src/domain/text.mjs`, one after the other: mentions, code spans, new lines and secrets. Each time a different test in `test/unit/properties.test.mjs` failed. The job `test-github` had not run on GitHub when I wrote this.

### KU-17 What did you not understand, and work around?

Two of the new tests failed at first, and I thought they had found faults. They had not: GitHub makes a link of `www.` only at the start of a word, and mentions nobody inside code. I changed the tests to say that. For the first I read the source of GitHub's parser, for the second I trust its documentation.
