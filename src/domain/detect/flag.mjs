// A feature flag that the diff adds or reads for the first time: through one of the
// common libraries, or under a name that says so.

import { CODE, fileTerms, isComment, isDoc, isTest, unique } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */

const KEY = `\\s*[:"'\`]([\\w][\\w.:/-]{1,80})`;
/** Calls whose first text is the key of a flag. */
const LIBRARIES = [
  // LaunchDarkly, OpenFeature
  new RegExp(`\\b(?:bool|string|int|double|json|float)?[vV]ariation(?:Detail)?\\(${KEY}`, "g"),
  new RegExp(`\\b(?:get|use)(?:Boolean|String|Number|Object)(?:Flag)?(?:Value|Details)\\(${KEY}`, "g"),
  // Unleash, GrowthBook, PostHog, Statsig, Split, Flipper, .NET FeatureManagement
  new RegExp(
    `\\b(?:unleash|flags?|features?|featureManager|_featureManager|growthbook|gb|posthog|statsig|Statsig)\\w*\\??\\.(?:isEnabled|is_enabled|isOn|isOff|isFeatureEnabled|feature_enabled|checkGate|getFeatureFlag|get_feature_flag|IsEnabledAsync)\\(${KEY}`,
    "g",
  ),
  new RegExp(
    `\\b(?:useFlag|useFeatureFlag|useFeatureIsOn|useFeatureValue|useFeatureFlagEnabled|useGate|getTreatment|isFeatureEnabled|FeatureGate)\\(${KEY}`,
    "g",
  ),
  new RegExp(`\\bFlipper(?:\\.enabled\\?\\(|\\[|\\.enable\\()${KEY}`, "g"),
  // django-waffle
  new RegExp(`\\b(?:flag_is_active\\([^,]{1,40},|switch_is_active\\(|sample_is_active\\()${KEY}`, "g"),
];
const NAMED = [
  /\b((?:[A-Z][A-Z0-9]*_)*(?:FEATURE_FLAG|FEATURE|FF)_[A-Z0-9_]{2,})\b/g,
  /\b(?:featureFlags?|feature_flags?|FeatureFlags?)(?:\.|\[["'])(\w{2,})/g,
];
const FLAG_FILE = /(^|\/)(feature[-_]?flags?|flags)\.([cm]?[jt]s|json|ya?ml|py|rb|go)$/i;
const ENTRY = /^\s*["']?([A-Za-z][\w-]{2,})["']?\s*[:=]\s*(?:\{|true\b|false\b|True\b|False\b|["'](?:on|off)["'])/;
/** Parts of a flag library or a definition, not names of flags. */
const NOT_A_FLAG =
  /^(enabled|disabled|default|defaultValue|value|description|type|variants|rollout|key|get|set|has|useFlags|provider|client)$/i;

/** @param {ChangedFile} file @param {string} text @returns {string[]} */
const keysIn = (file, text) => {
  const keys = [...LIBRARIES, ...NAMED].flatMap((r) => [...text.matchAll(r)].map((m) => m[1]));
  const entry = FLAG_FILE.test(file.path) ? ENTRY.exec(text)?.[1] : undefined;
  if (entry) keys.push(entry);
  return keys.filter((k) => !NOT_A_FLAG.test(k));
};

/** @type {Detector} */
export const flag = (files) => {
  const relevant = files.filter(
    (f) => (CODE.test(f.ext) || FLAG_FILE.test(f.path) || /^\.env/.test(f.base)) && !isTest(f) && !isDoc(f),
  );
  const known = new Set(
    relevant.flatMap((f) => f.lines.filter((l) => l.type !== "+").flatMap((l) => keysIn(f, l.text))),
  );
  /** @type {Finding[]} */
  const found = [];
  for (const file of relevant) {
    for (const l of file.added) {
      if (isComment(l.text, file.ext)) continue;
      for (const key of keysIn(file, l.text)) {
        if (known.has(key)) continue;
        found.push({
          does: "uses the flag",
          name: key,
          path: file.path,
          line: l.n,
          terms: [key, key.replace(/[-_.]+/g, " "), ...fileTerms(file.path)],
        });
      }
    }
  }
  return unique(found);
};
