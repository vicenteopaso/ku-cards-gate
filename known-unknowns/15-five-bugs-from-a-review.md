# Five bugs that a review of 0.2.0 found

### KU-10 Which failure will nobody hear about now?

None that was heard about before. In `src/app/gate.mjs` the lines that read `.env.example`, the manifests and the licence now name another commit, the tip of the base branch. If one of these files cannot be read, it still counts as absent, and the gate asks once too often. When the tip itself cannot be read, the result is "Not checked".

### KU-11 What happens at ten times the load?

`per_page=1&page=2` asks GitHub for a comparison without its files, so a larger change does not make the answer larger. Every run now makes one more request, and a second one when a file has no patch. The built-in token has 1,000 requests an hour for a whole repository. I did not measure how close a busy repository is to that.

### KU-14 What did you assume and never check?

That the workflow token may ask for a branch and for a comparison in a private repository. GitHub lists both under `contents: read`, and I called both on public repositories only. I have not tried GitHub Enterprise Server either.

### KU-16 What did you add that nobody asked for?

The review asked for the settings and the ledger from the tip of the base branch. I read `.env.example`, the manifests and the licence there as well, because they answer the same question: what does the base branch already have? The two checks on patterns and on settings that are there twice also cover custom cards and releases.

### KU-17 What did you not understand, and work around?

When GitHub moves `pull_request.base.sha`. In one public repository all 25 open pull requests that I looked at had one that was behind the branch, and I found no page that explains it. For the settings I stopped using it. For the place where a change began I still use it: in 241 pull requests it gave the same commit as the tip, and after a merge it is the only one of the two that is right.

### KU-18 Which instruction did you not follow, and why?

The review came with a pattern for footers, to use as it is. I cut the spaces at both ends of a line first and took them out of the pattern, because a long run of spaces made it slow. It drops the same lines.
