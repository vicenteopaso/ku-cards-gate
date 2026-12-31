# Answers in the pull request, kept by the gate, with a follow-up where one is needed

### KU-05 Who can do something now that they could not do before?

A new workflow, `ku-cards-save.yml`, gets `contents: write` and `pull-requests: write`. It can add files to any branch that accepts them, and open pull requests. It starts after a push to `main`, or by hand by someone with write access, and it runs the code that is on `main`. The check keeps `contents: read` and `pull-requests: write`, and does not load the module that writes. Whoever writes a description can now have text of theirs in a file on `main`, but only after somebody merged that pull request.

### KU-14 What did you assume and never check?

What GitHub answers when a protected branch refuses the commit of a workflow. A private repository on GitHub Free has no protected branches, so I could not try it. I read it in four public reports. GitLab I have not tried at all: its part ran against a stand-in on this machine only. The numbers in ADR-0015 come from answers that I sorted myself.

Follow-up: open. The first merge in this repository after this one shows what a protected `main` answers. GitLab needs a project there, and the owner decides about that.

### KU-21 What did you try that did not work?

`pull_request_target` was the first choice for saving after the merge, until I read that GitHub has blocked it by default in public repositories since 2 December 2026. A concurrency group was the first choice against two merges at the same moment. By default it keeps one waiting run and cancels the others, so a third merge would have cost the second its entry. A branch of its own for the ledger was my way around a protected `main`, and the owner refused a second long-lived branch. Then I had every answer end in a decision, and the owner refused that too: only an answer that calls for action should get attention.

### KU-25 Which name did you invent, and who else will understand it?

The branch `ku-cards/entries`, the setting `followUps` and the line `Follow-up:`. The branch is part of the code, so a repository that already has one with this name cannot choose another.

Follow-up: none, the name is unlikely to be taken, and a setting for it would be one more thing to explain.
