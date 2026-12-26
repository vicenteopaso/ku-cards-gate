# Refuse answers that are already in the ledger

### KU-14 What did you assume and never check?

That one GraphQL request can return a ledger with thousands of entries. I found no published limit that forbids it, and I have not tried a large one. If GitHub refuses, the comment says that nobody compared the answers, and the check goes on.

### KU-22 Which input would break this?

An old answer with one word changed. The comparison is word for word, so it passes, and only a reviewer can notice. Entries more than two folders down inside the ledger are not compared at all.

### KU-25 Which name did you invent, and who else will understand it?

The status `repeated`, for an answer that an older entry already has. It stands next to `copied`, which means that the answer repeats the card itself. The two are easy to mix up.
