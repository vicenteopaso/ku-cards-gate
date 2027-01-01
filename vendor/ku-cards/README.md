# KU Cards, vendored

These files are **not** under the MIT licence of this repository.

`cards.json` is part of [KU Cards](https://github.com/vicenteopaso/ku-cards) by Vicente Opaso. It is free to use, not to sell: [CC BY-NC 4.0](./CC-BY-NC-4.0.txt) with an [additional permission](./ADDITIONAL-PERMISSION.md) that lets anyone, including companies, use the cards internally and in their own repositories, CI and pull requests.

The pictures in `answered/` are **changed copies** of the cards in `dist/png/` of KU Cards, under the same licence. On a card, white stands for what is unknown. In these copies the white part is filled in with the ink of the suit, and they are half the size. Cards without an answer are shown as they are, from the repository of the deck.

`source.json` notes the version and the checksum of each file. Do not edit these files by hand. Run `npm run sync -- <tag>`; `npm run check` fails if a checksum does not match.
