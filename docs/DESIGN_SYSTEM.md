# Design System

The gate has one surface: a comment in a pull request. GitHub decides its fonts, colours and spacing. This page is about what is left to decide: words, order and amount. The visual identity of the cards belongs to [ku-cards](https://github.com/vicenteopaso/ku-cards).

The tokens, themes and components of the template do not apply ([ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md)).

## 1. Principles

1. **What is open comes first,** with a text to copy, because somebody has to do something about it. The answers follow, and once nothing is open they are all there is.
2. **Short enough to be read.** Answers cut after 600 characters or eight lines, one suggestion, at most twelve pictures.
3. **One comment, always current.** It is the only place with questions and answers. Never a second one, no edit when nothing changed, and a comment whose answers it has taken over is folded.
4. **Words carry the meaning.** Pictures and red crosses only repeat what the text says.
5. **White is what nobody knows.** A card is shown as it is printed while it is open. Once it is answered, its white part is filled in with the ink of its suit.
6. **Honest about the limit.** Every comment ends with what the gate cannot know.

## 2. Vocabulary

| Word | Meaning | Not |
| --- | --- | --- |
| Card | A question | Rule, check, item |
| Answer | What somebody wrote about a card | Response, reason, justification |
| Draft | An answer by an agent where a person has to answer, or the other way round | Invalid answer |
| Gate | The check | Bot, linter, reviewer |
| Open | A card that still needs an answer | Failed, violated, invalid |

## 3. Writing

- Say what the diff does: "The diff adds `p-retry`, and the answer does not name it."
- Do not blame. The author may be a person on their first pull request.
- Plain words, full sentences, sentence case.
- Things from the diff are shown as code, with the file and the line.
- No emoji and no badges.

## 4. Markdown we use

Two levels of headings, bold for questions, quotes for answers, a table to put each card next to its text, `<sub>` for the number and who answered, and one block of code to copy. Nothing else. Untrusted text goes through `quote()`, `code()` or `inert()`.

## 5. Checking a change

Run `pnpm generate`, then read [`examples/blocked.md`](../examples/blocked.md) on GitHub, on a wide screen and on a phone, and once without pictures.

## Related

[Accessibility](./ACCESSIBILITY.md) · [The comment](./components/pull-request-comment.md) · [SPEC-0004](./specs/0004-show-the-answers/spec.md)
