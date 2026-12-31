<!-- ku-cards-gate -->

## Known unknowns for this PR

All 5 questions are answered. **2 answers call for action.**

### Call for action

- **KU-01**: `did not compare`
- **KU-15**: `No test covers`

The words above say that something was not tried, is missing or is left to do, and nothing says what happens with it. The check does not wait for this, so please look at it before the merge. For each one, do one of these:

1. Change it in this pull request, and correct the answer.
2. Open an issue, and link it below the answer, such as `Follow-up: #58`.
3. Say below the answer why it can stay, such as `Follow-up: none, the button is hidden until it works.`

Not yours to decide? Write `Follow-up: open` and who decides. Then it stays at the top until somebody has.

### The answers

**What did you add that someone else maintains?** <sub>KU-01. In the diff: `csv-stringify`</sub>
> `csv-stringify`, to get quoting right. It is part of the node-csv project and has no dependencies of its own. I did not compare it with other libraries.

**What happens to the data that already exists?** <sub>KU-02. In the diff: `orders`</sub>
> `orders.exported_at` is empty for every order placed before this change, so the first export contains all of them. I ran the migration on the seed data only, not on a copy of production.

**What did you assume and never check?** <sub>KU-14</sub>
> That no shop has more than about 50,000 orders. The export builds the whole file in memory, and I found no number to check this against.

**Which test would fail if you were wrong, and did you run it?** <sub>KU-15</sub>
> `quotes commas and line breaks` fails if the format is wrong. I ran it before and after the change. No test covers a very large export.

**What did you add that nobody asked for?** <sub>KU-16</sub>
> Nothing.

### A question you could ask the author

**What must the next person know before changing this?** <sub>KU-32</sub>

Optional and not checked. Ask it in your review if the answer would change your decision.

<sub>This check sees that each question has an answer and that the answer names what the diff contains. It cannot see whether the answer is true. That part is for the reviewer. If the check itself is wrong, [tell its makers](https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose). [KU Cards](https://github.com/vicenteopaso/ku-cards/tree/v0.1.0) 0.1.0 by Vicente Opaso, CC BY-NC 4.0.</sub>
