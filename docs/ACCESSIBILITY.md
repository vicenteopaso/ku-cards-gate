# Accessibility

WCAG 2.1 AA is the floor (CONSTITUTION-12). GitHub is responsible for the page around the comment: colours, contrast, focus, keyboard. We are responsible for what we put into it. The template's rules for pages, forms and dialogs do not apply ([ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md)).

## 1. Requirements for the comment

- **Headings in order.** The comment starts at level 2, below the title that GitHub gives the page, and skips no level.
- **Pictures.** Each has a short text (`Card KU-01`). The question stands next to it as text, so the picture adds nothing that someone could miss. The full description of each picture is in `cards.json`.
- **Links have names** that make sense out of context. No "here", no bare address.
- **Nothing by colour or symbol alone.** "3 of 6 questions answered" is said in words. An answered card looks different from an open one, and stands under another heading, with its answer next to it.
- **Tables for layout** have no header cells and read in order: picture, question, number and who answered, then the answer or the reason.
- **Plain language.** Short sentences, no jargon that the diff did not bring along.
- **Works without pictures:** when they are turned off, blocked, or not loaded yet.

## 2. Requirements for documents

- One level 1 heading for each page, levels in order, link texts that say where they lead.
- Diagrams have the same content as text nearby.

## 3. Testing

| Layer | What |
| --- | --- |
| Automated | `pnpm test:a11y`: headings, texts for pictures, names of links, the comment without pictures, no meaning by symbol |
| Manual | Read a changed comment once with a screen reader and once with pictures blocked |

The automated tests look at the Markdown, not at the page that GitHub makes of it.

## 4. Known limits

- The comment is in English only.
- On narrow screens GitHub lets wide tables scroll sideways.

## Related

[Design System](./DESIGN_SYSTEM.md) · [Review Checklist §3](./REVIEW_CHECKLIST.md) · [Testing](./TESTING.md)
