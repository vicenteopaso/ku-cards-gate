# Pull request comment

The one comment the gate keeps in a pull request, and the only place with its questions and answers. The job summary shows the same text.

| Field     | Value |
| --------- | ----- |
| Location  | [`src/ui/comment.mjs`](../../src/ui/comment.mjs), and [`src/ui/cards.mjs`](../../src/ui/cards.mjs) for the pictures |
| Status    | stable |
| Spec      | [SPEC-0004](../specs/0004-show-the-answers/spec.md) |

## Input

| Name | Type | Required | Description |
| ---- | ---- | -------- | ----------- |
| `deck` | `Deck` | Yes | The vendored cards, for questions, pictures and the credit line |
| `config` | `Config` | Yes | Only `images` is used |
| `result` | `Judgement` | Yes | Answered and open cards with who wrote each answer, and the suggestion |
| `mode` | `Mode` | Yes | `advise` adds one sentence |
| `ledger` | `LedgerPart` | No | What the ledger refuses, and whether a workflow keeps the answers |
| `place` | `Place` | No | Where the answers are: in a comment, the description or a file |
| `pictures` | `string` | No | Address of the answered cards at the version that runs |
| `waits` | `Row[]` | No | Answers that call for action and make the check fail |
| `notes` | `string[]` | No | For example that the pull request changes the settings, or that the description has answers |

The types are in [`types/index.d.ts`](../../types/index.d.ts).

## Example

Real output for two sample pull requests: [passing](../../examples/passing.md) and [blocked](../../examples/blocked.md).

## Accessibility

- **Structure:** a level 2 heading, then level 3 for "Call for action", "Still open", "How to answer", "The answers" and "A question you could ask the author".
- **Pictures and links:** each picture is a link to its card and carries the text "Card KU-01".
- **Without pictures or colour:** every question, reason and instruction is text.

## States

| State | What it says |
| ----- | ------------ |
| Everything answered | "All 5 questions are answered." and each card filled in, with its answer |
| Some open | "3 of 6 questions answered. Still open: KU-01, KU-04 and KU-15.", one row for each, and a text to copy |
| The wrong one has answered | The card stays open. The answer is below it as a draft, with who has to answer |
| An answer calls for action | "1 answer calls for action." in the first line, then the words that say so and three ways to deal with it |
| With a ledger | That the answers stay with the commit after the merge, or that no workflow does it, or an older entry that must stay as it is |
| Not checked | "Not checked." and why |

## Testing

| Level | File | Covers |
| ----- | ---- | ------ |
| Unit  | `test/unit/judge.test.mjs`, `test/unit/replies.test.mjs`, `test/unit/text.test.mjs`, `test/unit/followup.test.mjs` | Order, size, escaping, who answered, what calls for action |
| A11y  | `test/a11y/comment.test.mjs` | Structure, names, no pictures |
| E2E   | `test/e2e/gate.test.mjs`, `test/e2e/answer.test.mjs` | Posting, replacing, folding, hostile text |

## Notes and gotchas

- It starts with a hidden marker. Together with the bot account, that is how the gate finds its comment again. Changing the marker leaves an old comment behind in every open pull request.
- With a token of a person in place of the job's token, the gate does not find its own comment and adds a new one each time.
- GitHub adds mentions and references after Markdown. They are broken with a zero-width space, which also ends up in text that people copy from an answer. Names shown as code are not changed.
