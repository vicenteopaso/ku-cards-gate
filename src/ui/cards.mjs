// The cards as pictures. White on a card means that nobody knows, so a card with an answer
// comes with its white part filled in. The pictures only repeat what the text next to them says.

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").Deck} Deck */
/** @typedef {{ card: Card, isAnswered?: boolean, text: string }} Shown */
/** @typedef {{ deck: Deck, images: boolean, pictures: string }} Album pictures: where the answered cards are */

const WIDTH = 120;
/** More would make a comment slow to load. The others are shown as text. */
export const MAX_PICTURES = 12;

/** The back of the deck stands in for cards that a team wrote itself. */
const BACK = "back.png";

/** @param {Deck} deck @param {Card} card */
const pageOf = (deck, card) => `${deck.repository}/blob/${deck.tag}/${card.source}`;

/** @param {Shown} shown @param {Album} album */
const pictureOf = ({ card, isAnswered }, { deck, pictures }) => {
  const own = deck.repository.replace("https://github.com/", "https://raw.githubusercontent.com/");
  const path = card.files?.png ?? `dist/png/${BACK}`;
  const source = isAnswered ? `${pictures}/${path.split("/").at(-1)}` : `${own}/${deck.tag}/${path}`;
  const picture = `<img src="${source}" width="${WIDTH}" alt="Card ${card.id}">`;
  return card.source ? `<a href="${pageOf(deck, card)}">${picture}</a>` : picture;
};

/**
 * Cards below each other, each with its picture on the left. Without pictures, the text alone.
 *
 * @param {Shown[]} shown @param {Album} album @returns {string[]}
 */
export const layOut = (shown, album) => {
  const pictured = album.images ? shown.slice(0, MAX_PICTURES) : [];
  const rows = pictured.map(
    (one) =>
      `<tr><td width="${WIDTH + 26}" valign="top">${pictureOf(one, album)}</td><td valign="top">\n\n${one.text}\n\n</td></tr>`,
  );
  const table = rows.length ? [`<table>\n${rows.join("\n")}\n</table>`] : [];
  return [...table, ...shown.slice(pictured.length).map(({ text }) => text)];
};
