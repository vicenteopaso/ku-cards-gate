import { readFileSync } from "node:fs";

const file = new URL("../../vendor/ku-cards/cards.json", import.meta.url);

/**
 * The cards, as published by the ku-cards repository. The name and the KU prefix
 * come from here. `pnpm check` compares the file with its checksum.
 *
 * @returns {import("../../types/index.d.ts").Deck}
 */
export const loadDeck = () => JSON.parse(readFileSync(file, "utf8"));
