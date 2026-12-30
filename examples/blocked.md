<!-- ku-cards-gate -->

## Known unknowns for this PR

3 of 7 questions answered. Still open: **KU-01**, **KU-04**, **KU-11** and **KU-15**.

**What happens when the service you now call says no?** <sub>KU-03. In the diff: `api.stripe.com`</sub>
> If `api.stripe.com` still fails after three tries, the customer sees "Payment not completed" and nothing is charged. I did not test what happens when Stripe answers after our own timeout.

**What did you assume and never check?** <sub>KU-14</sub>
> That Stripe treats two requests with the same idempotency key as one. Their documentation says so. I did not try it.

**What did you add that nobody asked for?** <sub>KU-16</sub>
> I also moved the timeout to a constant. It is not needed for this change.

### Still open

<table>
<tr><td width="186"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/01-new-dependency.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-01.png" width="160" alt="Card KU-01"></a></td><td>

**KU-01: What did you add that someone else maintains?**

The diff adds `p-retry` (`package.json:16`), and the answer does not name it.

</td></tr>
<tr><td width="186"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/04-silenced-test.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-04.png" width="160" alt="Card KU-04"></a></td><td>

**KU-04: Which test did you silence, and what was it checking?**

The answer says nothing, but the diff skips `refunds a cancelled order once` (`src/payments/charge.test.ts:32`).

</td></tr>
<tr><td width="186"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/11-limit-change.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-11.png" width="160" alt="Card KU-11"></a></td><td>

**KU-11: What happens at ten times the load?**

The diff sets `TIMEOUT` (`src/payments/charge.ts:4`) and `retries` (`src/payments/charge.ts:9`). There is no answer yet.

</td></tr>
</table>

**KU-15: Which test would fail if you were wrong, and did you run it?**

There is no answer yet.

To answer, edit the description of this pull request and write under a heading such as `### KU-01`. The check then runs again.

### A question you could ask the author

**What must the next person know before changing this?** <sub>KU-32</sub>

Optional and not checked. Ask it in your review if the answer would change your decision.

<sub>This check sees that each question has an answer and that the answer names what the diff contains. It cannot see whether the answer is true. That part is for the reviewer. If the check itself is wrong, [tell its makers](https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose). [KU Cards](https://github.com/vicenteopaso/ku-cards/tree/v0.1.0) 0.1.0 by Vicente Opaso, CC BY-NC 4.0.</sub>
