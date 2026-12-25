## What changed and why

Card payments that fail because of a network error are tried again, up to three times.

## Known unknowns

- **KU-01** Added a small helper for retries.
- **KU-03** If `api.stripe.com` still fails after three tries, the customer sees "Payment not completed" and nothing is charged. I did not test what happens when Stripe answers after our own timeout.
- **KU-04** Nothing.
- **KU-14** That Stripe treats two requests with the same idempotency key as one. Their documentation says so. I did not try it.
- **KU-16** I also moved the timeout to a constant. It is not needed for this change.
