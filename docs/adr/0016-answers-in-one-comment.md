# ADR-0016: Questions and answers in one comment

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Accepted                               |
| **Date**       | 2027-01-02                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product, security                      |
| **Related**    | SPEC-0001, SPEC-0004, SPEC-0013, ADR-0008, ADR-0009, ADR-0017. Replaces the part of ADR-0014 about where the answers are |

## Context and problem statement

The author answers in the description, and the gate repeats the answers in its comment. So the same questions stand on the page twice. An answer is an edit of the description, which starts every workflow that listens to `edited`. And a reviewer who wants to answer has to edit what somebody else wrote.

The owner asked for one place, for the cards to be seen, and for answers that do not start the whole of CI. Where do the answers go?

## Decision drivers

- One place on the page for questions and answers.
- People and agents can both answer, and nobody edits what another has written.
- An answer starts nothing but the gate.
- The result of the check is true, without a new commit and without a click.
- No server, no app, no key (CONSTITUTION-20, CONSTITUTION-22).

## Considered options

1. **Answer with a comment. The gate moves the answer into its own comment and folds the other**
2. Everyone edits the comment of the gate
3. The gate writes its questions into the description, and has no comment
4. One review thread for each question
5. Keep the description, and have a workflow that only the gate listens to

## Decision

**Chosen option:** 1.

- **The comment of the gate is the board.** It shows every card that is asked, with its picture, and below the open ones a text to copy. Once a card is answered, the answer stands next to it, and the white part of the picture is filled in.
- **To answer, write a comment.** From the author any form counts that counted in the description. From others only a heading such as `### KU-14` does, because "KU-14: are you sure?" is what a reviewer writes.
- **The gate folds that comment** as resolved when it holds nothing but answers. So the page has one place again. Whoever wants to read the original can open it, and each answer links to it.
- **To correct an answer, edit the comment or write a new one.** The newest counts.
- **Who may answer:** the author, bots, and accounts that may write to the repository. In a public repository anyone can comment, and a stranger must not turn a check green.
- **The description does not count any more.** If it still holds answers, the board says so. Outside GitHub the gate writes no comment, and the answers stay where they were (ADR-0013).

**How the check finds out.** A comment starts no check on the pull request. GitHub runs workflows for `issue_comment` on the default branch, and their result belongs to no pull request. So a second workflow reads the answers, updates the board, and compares its verdict with that of the last check. Only when they differ does it run the check again: the failed jobs when all is answered, and the whole workflow when something is open again. Running again keeps the name and the commit of the check, so a required check turns green in its place.

**What that costs.** A third permission for that second workflow, `actions: write`. With it a token can start and stop workflow runs, and delete their logs. It cannot write to the repository. The check does not get it, and a test makes sure that only this action loads the code for it.

**What an untrusted comment can do.** The workflow runs from the default branch, without a checkout and without a `run:` step. The comment is read through the API as text. The condition of the job looks only for a card number, so most comments start nothing.

### Consequences

**Positive**

- One place, and the cards are in it.
- An answer starts one job of a few seconds. The tests, the build and the preview do not run.
- A reviewer can answer, and everyone sees who did.
- No push for an answer, with and without a shuffle.

**Negative**

- A second workflow file to install. Without it the check still reads the comments, but somebody has to run it again by hand.
- On the pull request that installs the gate, the second workflow is not on the default branch yet. Run the check again by hand there.
- After the upgrade, answers in the description of an open pull request count no more. The author has to post them as a comment.
- On a pull request from a fork, the token of the check can only read. The questions are in the summary of the job until the first answer arrives. The second workflow may write, so from then on there is a board.
- GitHub runs a whole workflow file again, or its failed jobs. So the gate needs a file of its own.
- GitHub runs nothing again that is older than 30 days. Then it takes a push.

## Pictures

- The cards are loaded from `ku-cards` at the version that is vendored here, as before (ADR-0009). Up to twelve, because more make a comment slow.
- On a card, white stands for what is unknown. The deck has a rule for it: nothing else is white. So an answered card is the same picture with that part filled in, in the ink of its suit.
- `scripts/pictures.mjs` makes these pictures from the originals, with nothing but Node. They are in `vendor/ku-cards/answered/`, half the size, under the licence of the cards, with a note that they were changed.
- The text next to a picture says everything that the picture says. `"images": false` turns them off.

## Validation

Tried on 2027-01-02 in a private scratch repository, before the code was written:

- A workflow on `issue_comment` with `pull-requests: write` can fold a comment of somebody else as resolved, and GitHub then says so in the API.
- With `actions: write` it can run the failed jobs of another workflow again. The check of the pull request went from red to green about ten seconds later, without a commit.
- The built-in token may ask which rights an account has.

And with the code of this change, in the same repository, on a check that fails while a card is open:

- The last answer turned the check green within 30 seconds. The other workflow on that pull request did not run again.
- Deleting that answer turned it red, and an edit of an older comment that is folded turned it green again.
- An answer right after a push: both workflows ran, and the check included the answer.
- Two comments without a card number, one second after an answer, did not push the answer out of the queue.

## Pros and cons of the options

### 1. A comment that the gate moves and folds

- Good: works for people, agents and forks. Nobody edits the text of another. Bad: a second workflow, and a permission to run the check again.

### 2. Everyone edits the comment of the gate

- Good: one comment and nothing to fold. Bad: only people with write access can edit it, so not the author of a pull request from a fork. Two edits at the same moment lose one. The gate would have to tell an edit apart from its own text, which a stranger must not be able to fake.

### 3. The gate writes into the description

- Good: one place, and boxes to fill in. Bad: the gate edits what the author wrote, and every edit starts the workflows that listen to it. The description has no room for who said what.

### 4. Review threads

- Good: GitHub can require that they are resolved. Bad: they need a line of the diff to stand on, one for each question, and resolving one says nothing about its answer.

### 5. The description, with a workflow of its own

- Good: little to change. Bad: still two places, and nobody can keep other workflows from listening to `edited`.
