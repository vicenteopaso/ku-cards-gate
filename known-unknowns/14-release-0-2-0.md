# Release 0.2.0

### KU-14 What did you assume and never check?

That every place which names the gate's version is in this change. I searched for `0.1.0` and left the numbers of the deck, KU Cards, as they are.

### KU-15 Which test would fail if you were wrong, and did you run it?

The version sync check and `REQ-0009-01`, which fails when the install prompt names another version than `package.json`. Both ran with `pnpm verify`. Nothing checks the version in the README or in the pipeline templates.

### KU-16 What did you add that nobody asked for?

Two sentences left the install prompt: what they told an agent to change by hand is already right in the files of this release.

### KU-24 What does this make slower, larger or harder?

Nothing in how the gate runs: the change is version numbers and two sentences of the install prompt. It makes one thing harder until the release is published: the prompt and the templates on the default branch name a tag that does not exist yet.
