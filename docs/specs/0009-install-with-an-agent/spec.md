# SPEC-0009: Install with an agent

| Field      | Value |
| ---------- | ----- |
| Status     | draft: built and tested, waiting for the owner's review |
| Tier       | 1 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-26 |
| Related    | SPEC-0005, SPEC-0008 |

## 1. Problem

Setting up the gate takes a workflow, a settings file, instructions for agents and people, and a few choices. Many of those who want it work with an agent that could do all of that. Without instructions the agent guesses: old syntax, a tag that is not pinned, or made-up answers on its first pull request.

## 2. Goals and non-goals

**Goals**

- One text to paste into any coding agent, which leads to an open pull request
- The owner of the repository makes the choices, and the agent does the work

**Non-goals** (deliberately out of scope)

- An installer or a command line tool
- Changing branch rules or merging without the owner

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a maintainer, I want to paste one text into my agent and review one pull request. |
| US-02 | P2 | As a careful maintainer, I want to read that text before I use it. |

## 4. Requirements

- REQ-0009-01: `templates/install-prompt.md` MUST name only files that this repository has, and MUST install its current version.
- REQ-0009-02: The settings and the commands in the prompt MUST work as they are written.
- REQ-0009-03: The prompt MUST announce exactly the questions that the gate asks on the installing pull request.
- REQ-0009-04: The prompt MUST ask for a branch and a pull request, MUST forbid made-up answers, and MUST NOT ask for more permissions than the workflow has.
- REQ-0009-05: The prompt MUST ask for a report when its steps did not work, and MUST NOT let the agent send one before the owner has read it.

## 5. Acceptance criteria

- AC-0009-01 (REQ-0009-01): Given a template that was renamed, when the tests run, then they name the path in the prompt.
- AC-0009-02 (REQ-0009-02): Given the settings from the prompt, when its own command checks them, then it prints `ok`. With a mistake in them it names the mistake.
- AC-0009-03 (REQ-0009-03): Given the files that the prompt adds and no settings on the base branch, when the gate judges them, then it asks the cards that the prompt lists.
- AC-0009-04 (REQ-0009-04): Given the workflow template, when its permissions change, then the tests fail until the prompt says the same.
- AC-0009-05 (REQ-0009-05): Given the prompt, when it is read, then it has the address of the issue forms, names what to leave out, and asks for a yes first.

## 6. Cross-cutting concerns

- **Accessibility:** Plain Markdown.
- **Security:** The prompt pins the action to a commit, clones into a temporary folder and runs one command from it, which only parses the settings.
- **Privacy:** With the ledger it makes the agent say who can read the answers.
- **Performance:** N/A
- **Error states:** Step 8 of the prompt lists what can go wrong on the first pull request.
- **i18n / localization:** The prompt is in English and asks the agent to use the language of its user.
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[`templates/install-prompt.md`](../../../templates/install-prompt.md) · The site in [ku-cards](https://github.com/vicenteopaso/ku-cards) shows a copy of the prompt.
