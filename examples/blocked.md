<!-- ku-cards-gate -->

## Known unknowns for this PR

3 of 7 questions answered. Still open: **KU-01**, **KU-04**, **KU-11** and **KU-15**. **2 answers call for action.**

<sub>White on a card is what nobody has said yet. An answer fills it in.</sub>

### Call for action

- **KU-03**: `still fails` and `did not test`
- **KU-14**: `did not try`

The words above say that something was not tried, is missing or is left to do, and nothing says what happens with it. The check does not wait for this, so please look at it before the merge. For each one, do one of these:

1. Change it in this pull request, and correct the answer.
2. Open an issue, and link it below the answer, such as `Follow-up: #58`.
3. Say below the answer why it can stay, such as `Follow-up: none, the button is hidden until it works.`

Not yours to decide? Write `Follow-up: open` and who decides. Then it stays at the top until somebody has.

### Still open

<table>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/01-new-dependency.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-01.png" width="120" alt="Card KU-01"></a></td><td valign="top">

**What did you add that someone else maintains?**<br><sub>KU-01</sub>

The diff adds `p-retry` (`package.json:16`), and the answer does not name it.

</td></tr>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/04-silenced-test.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-04.png" width="120" alt="Card KU-04"></a></td><td valign="top">

**Which test did you silence, and what was it checking?**<br><sub>KU-04</sub>

The answer says nothing, but the diff skips `refunds a cancelled order once` (`src/payments/charge.test.ts:32`).

</td></tr>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/11-limit-change.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-11.png" width="120" alt="Card KU-11"></a></td><td valign="top">

**What happens at ten times the load?**<br><sub>KU-11</sub>

The diff sets `TIMEOUT` (`src/payments/charge.ts:4`) and `retries` (`src/payments/charge.ts:9`). There is no answer yet.

</td></tr>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/15-failing-test.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-15.png" width="120" alt="Card KU-15"></a></td><td valign="top">

**Which test would fail if you were wrong, and did you run it?**<br><sub>KU-15</sub>

There is no answer yet.

</td></tr>
</table>

### How to answer

Reply to this pull request with a comment. Copy the text, and write below each heading.

```markdown
### KU-01 What did you add that someone else maintains?


### KU-04 Which test did you silence, and what was it checking?


### KU-11 What happens at ten times the load?


### KU-15 Which test would fail if you were wrong, and did you run it?


```

The answers then move onto the cards here, your comment is folded, and the check runs again. Nothing else in CI runs for it. To correct an answer, edit your comment or write a new one: the newest counts. An agent adds a last line with its name, such as `Answered-by: Claude`.

### The answers

<table>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/03-new-external-service.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/main/vendor/ku-cards/answered/KU-03.png" width="120" alt="Card KU-03"></a></td><td valign="top">

**What happens when the service you now call says no?**<br><sub>KU-03 · Claude, posted by [ana](https://github.com/acme/shop/pull/41#issuecomment-1) · in the diff: `api.stripe.com`</sub>

> If `api.stripe.com` still fails after three tries, the customer sees "Payment not completed" and nothing is charged. I did not test what happens when Stripe answers after our own timeout.

</td></tr>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/14-unchecked-assumption.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/main/vendor/ku-cards/answered/KU-14.png" width="120" alt="Card KU-14"></a></td><td valign="top">

**What did you assume and never check?**<br><sub>KU-14 · Claude, posted by [ana](https://github.com/acme/shop/pull/41#issuecomment-1)</sub>

> That Stripe treats two requests with the same idempotency key as one. Their documentation says so. I did not try it.

</td></tr>
<tr><td width="146" valign="top"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/16-unrequested-addition.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/main/vendor/ku-cards/answered/KU-16.png" width="120" alt="Card KU-16"></a></td><td valign="top">

**What did you add that nobody asked for?**<br><sub>KU-16 · Claude, posted by [ana](https://github.com/acme/shop/pull/41#issuecomment-1)</sub>

> I also moved the timeout to a constant. It is not needed for this change.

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
