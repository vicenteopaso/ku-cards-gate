# Keep the answers in a ledger, and shuffle the questions

The first entry. It covers pull requests 3 and 4, which brought the shuffle and this folder.

### KU-14 What did you assume and never check?

That people answer with more care when the answers stay public. The idea is the owner's, and it sounds right to me, but nobody has measured it here. The opposite can happen as well: some may write less.

### KU-15 Which test would fail if you were wrong, and did you run it?

`test/unit/ledger.test.mjs` for what counts as an entry and as a rewrite, and the tests for REQ-0008 in `test/e2e/gate.test.mjs` for whole runs. I ran them. They talk to a stand-in for GitHub. The ledger has not judged a real pull request yet, not even this one, because settings count after the merge.

### KU-16 What did you add that nobody asked for?

The check refuses entries with a known kind of key or password, and it refuses changes to older entries. Without the second, the ledger could be rewritten and would be worth little.

### KU-07 Who already calls this, and what breaks for them?

`schema/ku-cards.schema.json` gains the settings `ledger` and `shuffle`. Nobody uses the schema yet, because nothing has been released. A settings file without them means the same as before.

### KU-20 Which part are you least sure of?

The names of the files. The number of the pull request is known only once it is open, so an author has to guess it or rename the file. Any name works, but the folder may look untidy after a hundred of them.
