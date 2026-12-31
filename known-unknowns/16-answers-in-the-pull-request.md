# Proposal: answers in the pull request, kept by the gate

### KU-14 What did you assume and never check?

That a push which merges a change from a fork gives its workflow a token that can write. GitHub's documentation limits the token only for the events of a pull request, so it should. I have not tried it, and nothing else here has run either: this is a decision record and three specs. Before any code, the four things in the record's list "Not tested yet" have to be tried in a scratch repository.

### KU-21 What did you try that did not work?

Two ideas, both on paper. `pull_request_target` was the first choice for saving after the merge, until I read that GitHub has blocked it by default in public repositories since 2 December 2026. A concurrency group was the first choice against two merges at the same moment. By default it keeps one waiting run and cancels the others, so a third merge would have cost the second its entry.

### KU-25 Which name did you invent, and who else will understand it?

"(proposed)" after the number of a requirement. A test in this repository wants a test for every requirement, and these have no code yet. With the mark they stay out of that count, and without it the test asks for them. The keys `folder` and `branch` in the setting `ledger` are my invention too, and part of the first question to the owner.
