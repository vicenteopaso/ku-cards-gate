# KU Cards: what this pull request does not know

<!-- Written by scripts/generate.mjs in ku-cards-gate. The questions are from KU Cards 0.1.0 by Vicente Opaso, CC BY-NC 4.0 with an additional permission: https://github.com/vicenteopaso/ku-cards -->

KU Cards (short for Known Unknowns Cards) are questions about what the author of a change does not know. Answer them in the description of every pull request you open or update. A check reads the answers next to the diff, and the reviewer reads them first.

## Answer these every time

- **KU-07** What did you assume and never check? "Nothing" is allowed if it is true.
- **KU-08** Which test would fail if you were wrong, and did you run it? A sentence, also when no test covers it.
- **KU-09** What did you add that nobody asked for? "Nothing" is allowed if it is true.

## Answer these when the diff does it

| Card | When the diff | Question | Name this in the answer |
| --- | --- | --- | --- |
| **KU-01** | adds a package, or an action from another owner | What did you add that someone else maintains? | the package |
| **KU-02** | adds or changes a migration, a table or a schema file | What happens to the data that already exists? | the table, a column or the file |
| **KU-03** | calls a new host, or adds the client library of a known service | What happens when the service you now call says no? | the host or the service |
| **KU-04** | skips, removes or empties a test, or lets a test step fail in CI | Which test did you silence, and what was it checking? | the test or its file |
| **KU-05** | widens access: workflow tokens, cloud or cluster roles, grants, code owners | Who can do something now that they could not do before? | the permission, the role or the file |
| **KU-06** | reads an environment variable or secret that was not there before | What has to be set before this runs anywhere but here? | the variable |

If the diff contains several, name each one. From six on, five are enough.

## How to write an answer

Use a heading with the number of the card, and write the answer under it:

```markdown
## Known unknowns

### KU-01 What did you add that someone else maintains?

Added `date-fns` for time zone maths. One maintainer team, last release two months ago. I did not check its licence.
```

- Write what you did not check, not that everything is fine. "I do not know" is a good answer when you say what it is that you do not know.
- Never make up an answer to get past the check. The check cannot tell, but a reviewer will rely on it.
- Say what you ran and what you only read.
- Two or three sentences are enough.
- "TODO", "n/a" and text inside HTML comments do not count.
- When you push more commits, read your answers again and correct them.
