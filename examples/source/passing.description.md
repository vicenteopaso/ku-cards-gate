## What changed and why

Shop owners can now download their orders as a CSV file. Closes #218.

## Known unknowns

### KU-01 What did you add that someone else maintains?

`csv-stringify`, to get quoting right. It is part of the node-csv project and has no dependencies of its own. I did not compare it with other libraries.

### KU-02 What happens to the data that already exists?

`orders.exported_at` is empty for every order placed before this change, so the first export contains all of them. I ran the migration on the seed data only, not on a copy of production.

### KU-14 What did you assume and never check?

That no shop has more than about 50,000 orders. The export builds the whole file in memory, and I found no number to check this against.

### KU-15 Which test would fail if you were wrong, and did you run it?

`quotes commas and line breaks` fails if the format is wrong. I ran it before and after the change. No test covers a very large export.

### KU-16 What did you add that nobody asked for?

Nothing.
