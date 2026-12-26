# A prompt that installs the gate

### KU-14 What did you assume and never check?

That a coding agent follows nine steps to the end. I tested the files, the settings and the command that the prompt names, and which questions the first pull request gets. No agent has worked through it in a real repository yet. It also needs this repository to be public and version 0.1.0 to be released, and neither is the case today.

### KU-21 What did you try that did not work?

Nothing.

### KU-18 Which instruction did you not follow, and why?

This repository asks for the spec before the code. I wrote SPEC-0009 after the prompt and its tests, because the prompt itself was the thing to agree on.

### KU-22 Which input would break this?

A repository that is not a plain one: GitHub Enterprise Server without access to github.com, or one where the workflows live in another repository. The prompt does not mention either. The agent would notice when the clone fails or no check appears, and is told to stop there.
