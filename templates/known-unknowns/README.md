# What we did not know

Each file here belongs to one change. It holds the answers that its author gave to [KU Cards](https://github.com/vicenteopaso/ku-cards), a few questions about what they did not know, assumed or did not check. They were merged with the change, and they stay.

**On GitHub, newer answers are not in this folder.** They are attached to the commit that they are about, as [Git notes](https://git-scm.com/docs/git-notes). GitHub lists them on the page `/commits/refs/notes/ku-cards` of this repository. This brings them to your copy and shows them in the log:

```bash
git fetch origin refs/notes/ku-cards:refs/notes/ku-cards
git log --notes=ku-cards
```

- **Looking into a problem?** Find the commit with `git blame`, then read its note, or the file here with the number of its pull request. The cause may be written down already.
- **Adding a change?** On GitHub, answer in a comment on the pull request, and add nothing here. Only where the check cannot read your answers there, add one file with them. Write what you did not check, not that everything is fine. Leave out keys, passwords and personal data.
- **Same answer as last time?** Write it anew, for this change. A check refuses a sentence of more than eight words that is already here.
- **Found a mistake in an old entry?** Leave it as it is and say so in a new one. A check refuses changes to older entries.

An answer is what its author knew that day. Nobody has confirmed that it is true.

```markdown
# Export orders

### KU-14 What did you assume and never check?

I assumed the export is always UTF-8. Every sample file was, but I found nothing that promises it.

### KU-01 What did you add that someone else maintains?

Added `date-fns` for time zone maths. One maintainer team, last release two months ago. I did not check its licence.
```

To read every answer to one card, run this in this folder: `git grep -A 6 -E "^#+ KU-14" -- .` For the notes, put their name in place of the folder: `git grep -A 6 -E "^#+ KU-14" refs/notes/ku-cards`
