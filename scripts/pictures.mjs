// The cards with an answer on them: the same pictures with the white part filled in, at half
// the size. White means that nobody knows, so an answered card has none left.
//
// Written by hand with what Node brings along, so that nobody has to install a library for it.
// scripts/sync-cards.mjs calls this. To look at one: node scripts/pictures.mjs <in.png> <out.png>

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync, inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const WHITE = [255, 255, 255];

/** @typedef {{ width: number, height: number, data: Uint8Array }} Picture RGBA, one byte each */

const paeth = (a, b, c) => {
  const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
};

/** Reads the one kind of PNG that the cards are: 8 bits, RGBA, not interlaced. @returns {Picture} */
export const decode = (png) => {
  if (!png.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG");
  let head;
  const packed = [];
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at);
    const type = png.toString("latin1", at + 4, at + 8);
    const body = png.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") head = body;
    if (type === "IDAT") packed.push(body);
    at += length + 12;
  }
  if (!head || head[8] !== 8 || head[9] !== 6 || head[12] !== 0) throw new Error("not an RGBA picture with 8 bits");
  const [width, height] = [head.readUInt32BE(0), head.readUInt32BE(4)];
  const raw = inflateSync(Buffer.concat(packed));
  const line = width * 4;
  const data = new Uint8Array(line * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (line + 1)];
    for (let x = 0; x < line; x += 1) {
      const i = y * line + x;
      const left = x >= 4 ? data[i - 4] : 0;
      const up = y ? data[i - line] : 0;
      const corner = y && x >= 4 ? data[i - line - 4] : 0;
      const guess = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter];
      data[i] = raw[y * (line + 1) + 1 + x] + guess;
    }
  }
  return { width, height, data };
};

const chunk = (type, body) => {
  const named = Buffer.concat([Buffer.from(type, "latin1"), body]);
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  named.copy(out, 4);
  out.writeUInt32BE(crc32(named), body.length + 8);
  return out;
};

const distance = (a, b) => a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0);

/** Each colour as one number, which is quick to count. @param {Picture} picture */
const pixelsOf = ({ data }) => new Uint32Array(data.buffer, data.byteOffset, data.length / 4);

/** The four bytes of such a number, in the order of the picture. @param {number} pixel */
const bytesOf = (pixel) => [...new Uint8Array(Uint32Array.of(pixel).buffer)];

/** Every colour, the one it has most of first. @param {Picture} picture */
const coloursOf = (picture) => {
  const counts = new Map();
  for (const pixel of pixelsOf(picture)) counts.set(pixel, (counts.get(pixel) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([pixel]) => pixel);
};

/** Writes a PNG with the 256 colours that the picture uses most. @param {Picture} picture */
export const encode = (picture) => {
  const { width, height } = picture;
  const ranked = coloursOf(picture);
  const palette = ranked.slice(0, 256).map(bytesOf);
  const index = new Map(
    ranked.map((pixel, n) => {
      if (n < 256) return [pixel, n];
      const far = palette.map((p) => distance(p, bytesOf(pixel)));
      return [pixel, far.indexOf(Math.min(...far))];
    }),
  );
  const pixels = pixelsOf(picture);
  const raw = Buffer.alloc((width + 1) * height); // each line starts with a 0: no filter
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) raw[y * (width + 1) + 1 + x] = index.get(pixels[y * width + x]);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 3, 0, 0, 0], 8);
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", head),
    chunk("PLTE", Buffer.from(palette.flatMap((c) => c.slice(0, 3)))),
    chunk("tRNS", Buffer.from(palette.map((c) => c[3]))),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

/** The ground of a card and the colour of its lines: what it has most of, besides white. @param {Picture} picture */
export const inksOf = (picture) => {
  const solid = coloursOf(picture)
    .map(bytesOf)
    .filter((c) => c[3] === 255)
    .map((c) => c.slice(0, 3));
  const [ground, ...others] = solid;
  return { ground, line: others.find((c) => distance(c, WHITE) > 100) };
};

/** How much of the white is in a colour that is a mix of three. @returns {number} from 0 to 1 */
const whiteIn = (colour, ground, line) => {
  const [l, w, c] = [line, WHITE, colour].map((v) => v.map((n, i) => n - ground[i]));
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  const det = dot(l, l) * dot(w, w) - dot(l, w) ** 2;
  const share = (dot(c, w) * dot(l, l) - dot(c, l) * dot(l, w)) / det;
  return Math.min(1, Math.max(0, share));
};

/**
 * Fill the white part with a colour. Only white and what touches it changes, because the edge of
 * a white shape is a mix of white and its neighbour.
 *
 * @param {Picture} picture @param {number[]} [fill] the colour of the lines when left out
 */
export const fillIn = (picture, fill) => {
  const { width, height } = picture;
  const { ground, line } = inksOf(picture);
  const colour = fill ?? line;
  const data = Uint8Array.from(picture.data);
  const [solid] = pixelsOf({ data: Uint8Array.of(...WHITE, 255) });
  const white = pixelsOf(picture).map((pixel) => Number(pixel === solid));
  const isWhite = (x, y) => x >= 0 && y >= 0 && x < width && y < height && white[y * width + x] === 1;
  const near = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy]));
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      if (!near.some(([dx, dy]) => isWhite(x + dx, y + dy))) continue;
      const i = (y * width + x) * 4;
      const was = [...picture.data.subarray(i, i + 3)];
      const share = isWhite(x, y) ? 1 : whiteIn(was, ground, colour);
      was.forEach((v, c) => (data[i + c] = Math.round(v - share * (255 - colour[c]))));
    }
  return { width, height, data };
};

/** Half the size, each pixel the mean of four. @param {Picture} picture */
export const halve = (picture) => {
  const [width, height] = [picture.width >> 1, picture.height >> 1];
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const four = [0, 1].flatMap((dy) => [0, 1].map((dx) => ((y * 2 + dy) * picture.width + x * 2 + dx) * 4));
      const alpha = four.reduce((sum, i) => sum + picture.data[i + 3], 0);
      const to = (y * width + x) * 4;
      for (let c = 0; c < 3; c += 1)
        data[to + c] = alpha
          ? Math.round(four.reduce((sum, i) => sum + picture.data[i + c] * picture.data[i + 3], 0) / alpha)
          : 0;
      data[to + 3] = Math.round(alpha / 4);
    }
  return { width, height, data };
};

/** @param {Buffer} png @param {number[]} [fill] */
export const answered = (png, fill) => encode(halve(fillIn(decode(png), fill)));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [from, to] = process.argv.slice(2);
  writeFileSync(to, answered(readFileSync(from)));
}
