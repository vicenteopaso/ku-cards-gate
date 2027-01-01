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

<table>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/01-new-dependency.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/main/vendor/ku-cards/answered/KU-01.png" width="120" alt="Card KU-01"></a></td><td valign="top">

**What did you add that someone else maintains?**<br><sub>KU-01 · Claude, posted by [ana](https://github.com/acme/shop/pull/41#issuecomment-1) · in the diff: `csv-stringify`</sub>

> `csv-stringify`, to get quoting right. It is part of the node-csv project and has no dependencies of its own. I did not compare it with other libraries.

</td></tr>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/02-data-change.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/main/vendor/ku-cards/answered/KU-02.png" width="120" alt="Card KU-02"></a></td><td valign="top">

**What happens to the data that already exists?**<br><sub>KU-02 · Claude, posted by [ana](https://github.com/acme/shop/pull/41#issuecomment-1) · in the diff: `orders`</sub>

> `orders.exported_at` is empty for every order placed before this change, so the first export contains all of them. I ran the migration on the seed data only, not on a copy of production.

</td></tr>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/14-unchecked-assumption.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/main/vendor/ku-cards/answered/KU-14.png" width="120" alt="Card KU-14"></a></td><td valign="top">

**What did you assume and never check?**<br><sub>KU-14 · Claude, posted by [ana](https://github.com/acme/shop/pull/41#issuecomment-1)</sub>

> That no shop has more than about 50,000 orders. The export builds the whole file in memory, and I found no number to check this against.

</td></tr>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/15-failing-test.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/main/vendor/ku-cards/answered/KU-15.png" width="120" alt="Card KU-15"></a></td><td valign="top">

**Which test would fail if you were wrong, and did you run it?**<br><sub>KU-15 · Claude, posted by [ana](https://github.com/acme/shop/pull/41#issuecomment-1)</sub>

> `quotes commas and line breaks` fails if the format is wrong. I ran it before and after the change. No test covers a very large export.

</td></tr>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/16-unrequested-addition.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/main/vendor/ku-cards/answered/KU-16.png" width="120" alt="Card KU-16"></a></td><td valign="top">

**What did you add that nobody asked for?**<br><sub>KU-16 · Claude, posted by [ana](https://github.com/acme/shop/pull/41#issuecomment-1)</sub>

> Nothing.

</td></tr>
</table>

### A question you could ask the author

<table>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/32-next-person.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-32.png" width="120" alt="Card KU-32"></a></td><td valign="top">

**What must the next person know before changing this?**<br><sub>KU-32</sub>

Optional and not checked. Ask it in your review if the answer would change your decision.

</td></tr>
</table>

<sub>This check sees that each question has an answer and that the answer names what the diff contains. It cannot see whether the answer is true. That part is for the reviewer. If the check itself is wrong, [tell its makers](https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose). [KU Cards](https://github.com/vicenteopaso/ku-cards/tree/v0.1.0) 0.1.0 by Vicente Opaso, CC BY-NC 4.0.</sub>
