# Release notes after release-drafter 8

### KU-14 What did you assume and never check?

That the new `change-template` renders as intended. Release Drafter runs only on a push to `main`, so no run has used this line. The log of the failed run also warns about older fields for categories and version labels, which I left as they are.

### KU-16 What did you add that nobody asked for?

Nothing.

### KU-23 What did you look up, and what did you only remember?

I looked up `$CHANGE_TITLE`, `$CHANGE_REFERENCE` and `$CHANGE_AUTHOR` in the README of release-drafter at the commit that the workflow pins. That the reference already starts with `#` comes from the same table.

### KU-21 What did you try that did not work?

Searching the version 8.0.0 release notes for the new variable names showed nothing. The names are in the README at the pinned commit.
