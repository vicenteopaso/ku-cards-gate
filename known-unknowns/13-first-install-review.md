# What the first installation in another repository showed

### KU-14 What did you assume and never check?

I assumed that the findings in the review of the first installation are right about the runs they describe. I wrote tests for the ones about the gate from its description, and did not open that pull request or run the gate on it again. I also assumed that GitHub's tree listing is complete for the repositories that use this: it cuts very large ones, and the gate would then ask about a package once too often.

### KU-15 Which test would fail if you were wrong, and did you run it?

`test/unit/first-install.test.mjs` has one test for each changed rule, with the lookalike that must still be caught. I ran it with `pnpm verify`. No test runs the new tree request against the real GitHub, and no agent has followed the new prompt.

### KU-16 What did you add that nobody asked for?

The line under the question for the reviewer now says that it is optional and not checked, and the comment says who asks whom. The owner asked for clearer wording while this was written; it was not part of the review.
