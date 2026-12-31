# Proposal: answers in the pull request, kept by the gate, each with a decision

The lines that start with "Decision" follow ADR-0015, which this pull request proposes. The gate does not ask for them yet.

### KU-14 What did you assume and never check?

That a push which merges a change from a fork gives its workflow a token that can write. GitHub's documentation limits the token only for the events of a pull request, so it should. I have not tried it, and nothing else here has run either: this is two decision records and four specs.

Decision: open. The list "Not tested yet" in `docs/adr/0014-the-gate-keeps-the-answers.md` has four things to try in a scratch repository before any code. The owner decides about that repository.

### KU-21 What did you try that did not work?

Three ideas, all on paper. `pull_request_target` was the first choice for saving after the merge, until I read that GitHub has blocked it by default in public repositories since 2 December 2026. A concurrency group was the first choice against two merges at the same moment. By default it keeps one waiting run and cancels the others, so a third merge would have cost the second its entry. A branch of its own for the ledger was my way around a protected `main`. The owner refused it, because it is a second long-lived branch.

Decision: fixed here, in `docs/adr/0014-the-gate-keeps-the-answers.md`. All three are out, with the reason.

### KU-25 Which name did you invent, and who else will understand it?

"(proposed)" after the number of a requirement. A test in this repository wants a test for every requirement, and these have no code yet. With the mark they stay out of that count, and without it the test asks for them. The setting `decisions` and the five forms of a decision are my invention too. "Accepted" also is the status of a decision record, which may confuse people here.

Decision: open. The owner approves the names together with the two records.
