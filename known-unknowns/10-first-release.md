# The first release, and the draft of its notes

### KU-14 What did you assume and never check?

That release-drafter 8 reads the new `.github/release-drafter.yml` the way its documentation says. The job only runs after a merge, so this pull request cannot show it. The first run on `main` will.

### KU-20 Which part are you least sure of?

Which number the draft will propose. The labels should give a minor version, but there is no earlier release to count from. The owner names the first tag by hand, `v0.1.0`.

### KU-26 What is only half finished?

The release itself. The tag `v0.1.0` of ku-cards has to exist first, because the comments of the gate show pictures from it. Until the gate has its own tag, the install prompt and the templates point to a version that nobody can fetch. A pull request from a fork has not been tried either.
