import { borrowed } from "./borrowed.mjs";
import { data } from "./data.mjs";
import { deletion } from "./deletion.mjs";
import { dependency } from "./dependency.mjs";
import { env } from "./env.mjs";
import { flag } from "./flag.mjs";
import { contract } from "./interface.mjs";
import { limits } from "./limits.mjs";
import { permission } from "./permission.mjs";
import { pipeline } from "./pipeline.mjs";
import { service } from "./service.mjs";
import { silenced } from "./silenced.mjs";
import { swallowed } from "./swallowed.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").DetectContext} DetectContext */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */

/**
 * The names on the left are the `trigger` values in cards.json. The order matters:
 * a later detector sees what the earlier ones found, so that nobody is asked about
 * the same line on two cards.
 *
 * @type {Record<string, Detector>}
 */
export const detectors = {
  dependency,
  data,
  service,
  test: silenced,
  permission,
  env,
  interface: contract,
  pipeline,
  deletion,
  swallowed,
  limits,
  flag,
  borrowed,
};

/**
 * @param {ChangedFile[]} files @param {DetectContext} [ctx]
 * @returns {Record<string, Finding[]>} findings for each trigger
 */
export const detect = (files, ctx = {}) => {
  /** @type {Record<string, Finding[]>} */
  const found = {};
  for (const [trigger, run] of Object.entries(detectors)) found[trigger] = run(files, { ...ctx, found });
  return found;
};
