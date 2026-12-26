# The flower as the logo

### KU-14 What did you assume and never check?

That the front page on GitHub shows the picture as I saw it. I looked at the file in a browser, on a light and on a dark ground, but not at the README on GitHub in its dark theme.

### KU-32 What must the next person know before changing this?

That the picture is a copy. When the logo changes in `ku-cards`, someone has to bring it here by hand, and nothing notices if they forget.

### KU-15 Which test would fail if you were wrong, and did you run it?

None. `pnpm verify` passes, but it only checks that the README and its links are in order. No test looks at a picture.

### KU-20 Which part are you least sure of?

The size. The logo is 96 pixels wide above the title, and on a phone it pushes the sentence that explains the gate a little further down.
