# A prompt that installs the gate

### KU-14 What did you assume and never check?

That a coding agent follows nine steps to the end. I tested the files, the settings and the command that the prompt names, and which questions the first pull request gets. No agent has worked through it in a real repository yet. It also needs this repository to be public and version 0.1.0 to be released, and neither is the case today.

### KU-21 What did you try that did not work?

Nothing.

### KU-18 Which instruction did you not follow, and why?

This repository asks for the spec before the code. I wrote SPEC-0009 after the prompt and its tests, because the prompt itself was the thing to agree on.

### KU-22 Which input would break this?

An old answer with one word changed. The comparison is word for word, so it passes, and only a reviewer can notice. Entries more than two folders down inside the ledger are not compared at all.
