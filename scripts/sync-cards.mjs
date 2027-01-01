// Copies one version of the cards into vendor/ku-cards, makes the pictures with an answer on
// them, and notes the checksums of all of it.
//
//   node scripts/sync-cards.mjs v0.1.0             from the ku-cards repository on GitHub
//   node scripts/sync-cards.mjs --from ../ku-cards from a local copy

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { answered } from "./pictures.mjs";

const REPOSITORY = "vicenteopaso/ku-cards";
const FILES = {
  "cards.json": "dist/cards.json",
  "ADDITIONAL-PERMISSION.md": "ADDITIONAL-PERMISSION.md",
  "CC-BY-NC-4.0.txt": "LICENSES/CC-BY-NC-4.0.txt",
};
/** The back of the deck has every colour. Its white petal belongs to the outer ring, which is pale. */
const PETAL = [0xcd, 0xd3, 0xe3];
const target = (name) => new URL(`../vendor/ku-cards/${name}`, import.meta.url);

const [first, second] = process.argv.slice(2);
if (!first || (first === "--from" && !second)) {
  console.error("Usage: sync-cards.mjs <tag> | --from <folder>");
  process.exit(1);
}

const read = async (path) => {
  if (first === "--from") return readFileSync(join(second, path));
  const response = await fetch(`https://raw.githubusercontent.com/${REPOSITORY}/${first}/${path}`);
  if (!response.ok) throw new Error(`${path} at ${first}: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
};

const files = {};
for (const [name, path] of Object.entries(FILES)) files[name] = await read(path);

const { version, tag, cards } = JSON.parse(files["cards.json"]);
if (first !== "--from" && tag !== first) throw new Error(`cards.json at ${first} says it is ${tag}`);
// the additional permission links to the licence text next to it
files["ADDITIONAL-PERMISSION.md"] = Buffer.from(
  files["ADDITIONAL-PERMISSION.md"].toString().replace("./LICENSES/CC-BY-NC-4.0.txt", "./CC-BY-NC-4.0.txt"),
);

// nobody answers the cards for reviewers here, so those stay as they are
const pictures = [...cards.filter((c) => c.kind !== "reviewer").map((c) => c.files.png), "dist/png/back.png"];
await Promise.all(
  pictures.map(async (path) => {
    const name = path.split("/").at(-1);
    files[`answered/${name}`] = answered(await read(path), name === "back.png" ? PETAL : undefined);
  }),
);
mkdirSync(target("answered"), { recursive: true });

const sha256 = {};
for (const [name, data] of Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))) {
  writeFileSync(target(name), data);
  sha256[name] = createHash("sha256").update(data).digest("hex");
}
writeFileSync(target("source.json"), `${JSON.stringify({ repository: REPOSITORY, tag, version, sha256 }, null, 2)}\n`);
console.log(`Vendored ${REPOSITORY} ${tag}. Now run: npm run generate`);
