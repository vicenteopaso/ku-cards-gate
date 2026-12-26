# Run the gate in GitLab and any other pipeline

### KU-08 What does the pipeline no longer stop?

The rule in `eslint.config.mjs` that only one module reads the environment now has a second one, `src/infra/terminal.mjs`. The rule against starting a process has one exception, `src/infra/git.mjs`. A test checks that this module starts nothing but `git`, and that the action does not load it. Both need the owner's yes in ADR-0013.

### KU-11 What happens at ten times the load?

I measured up to 26 changed files, which took less than half a second. Every modified file starts one more `git` process, eight at a time, so 250 files should take a few seconds. I did not try that. A single `git` call that runs into the `timeout` of two minutes ends the check with an error, not with a pass.

### KU-14 What did you assume and never check?

That each tool really sets the variables that its documentation names, and shows the report the way I expect. I ran the lines of all five setups in containers with those variables filled in by hand. I have not run any of them inside GitLab, Jenkins, CircleCI, Azure DevOps or Bitbucket.

### KU-24 What does this make slower, larger or harder?

A second way to read a change, next to the GitHub API. Whoever changes what the gate needs from a change now has to do it in `src/infra/github.mjs` and in `src/infra/git.mjs`, and look after five setups for tools that we do not use ourselves.

### KU-25 Which name did you invent, and who else will understand it?

`.ku-cards.json` and `.ku-cards.md` in the root of a repository that is not on GitHub. I chose them because a folder called `.github` would look out of place there. Nobody has asked for these names.
