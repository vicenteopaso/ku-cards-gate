# Proposal: answers in the pull request, kept by the gate, with a follow-up where one is needed

### KU-14 What did you assume and never check?

What GitHub answers when a protected branch refuses the commit of a workflow. A private repository on GitHub Free has no protected branches, so I could not try it. I read it in four public reports. GitLab I have not tried at all. The numbers in ADR-0015 come from a trial list of words, and I sorted the answers myself.

Follow-up: open. The first merge in this repository after the release shows what a protected `main` answers. GitLab needs a project there, and the owner decides about that.

### KU-21 What did you try that did not work?

Four ideas, all on paper. `pull_request_target` was the first choice for saving after the merge, until I read that GitHub has blocked it by default in public repositories since 2 December 2026. A concurrency group was the first choice against two merges at the same moment. By default it keeps one waiting run and cancels the others, so a third merge would have cost the second its entry. A branch of its own for the ledger was my way around a protected `main`, and the owner refused a second long-lived branch. Then I had every answer end in a decision, and the owner refused that too: only an answer that calls for action should get attention.

### KU-25 Which name did you invent, and who else will understand it?

"(proposed)" after the number of a requirement. A test in this repository wants a test for every requirement, and these have no code yet. With the mark they stay out of that count, and without it the test asks for them. The setting `followUps` and the line `Follow-up:` are my invention too.
