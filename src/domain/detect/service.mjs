// KU-03. A web address that the code calls and that the diff did not contain before,
// or the client library of a well-known service.

import { isComment, isDoc, isTest, unique, usable, withoutComment } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */

const URL_IN_CODE =
  /\b(?:https?|wss?|grpcs?):\/\/(?:[^\s/@"'`<>]*@)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?::\d+)?([^\s"'`<>)]*)/gi;

const NOT_A_SERVICE = [
  /(^|\.)(localhost|local|test|example|invalid)$/,
  /(^|\.)example\.(com|org|net)$/,
  /^(127|10|0)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\./,
  /^(www\.)?(w3|schema|json-schema|xmlsoap|purl|opensource|creativecommons|apache|gnu|mozilla)\.org$/,
  /^(schemas?|xmlns|docs?|developers?|help|support|learn|wiki|blog|registry|cdn|fonts)\./,
  /(^|\.)(github|gitlab|bitbucket|stackoverflow|wikipedia|npmjs|pypi|jsdelivr|unpkg|cdnjs|googleapis)\.(com|org|io)$/,
];
const IS_A_SERVICE =
  /^(storage|sheets|gmail|calendar|maps|oauth2|firestore|pubsub|fcm|translation|vision)\.googleapis\.com$|^api\.github\.com$/;

const CALLS =
  /\b(fetch|axios|ky|got|superagent|request|requests|httpx|aiohttp|urllib|urlopen|http\.(get|post|put|patch|delete|request|Get|Post|NewRequest)|NewRequest(WithContext)?|reqwest|HttpClient|RestTemplate|WebClient|HttpRequest|URI\.create|Faraday|HTTParty|RestClient|Net::HTTP|WebSocket|EventSource|sendBeacon|curl|wget|Invoke-(WebRequest|RestMethod))\b/;
const ADDRESS = /base_?url|api_?(url|host|base)|endpoint|webhook|service_?url|_URL\b/i;
const OWN_ADDRESS =
  /\b\w*(site|app|public|home|docs?|web|website|canonical|blog|repo|repository|source|license|support|help|privacy|terms|logo|image|icon|font|assets?|cdn)_?url\b/i;
const API_LOOK =
  /^(api|hooks|gateway|graphql|rpc|events|ingest|auth|oauth2?|login)\.|\/(api|graphql|oauth2?|webhooks?|rest|rpc)(\/|$)|\/v\d+(\/|$)/i;

const FILES =
  /^([cm]?[jt]sx?|vue|svelte|astro|py|rb|go|rs|java|kts?|scala|groovy|cs|fs|vb|php|swift|dart|exs?|sh|bash|ps1|ya?ml|toml|env|properties|tf|hcl)$/;

/** Short on purpose: libraries that exist only to call one company's service. @type {[RegExp, string][]} */
const CLIENTS = [
  [/^stripe$/, "stripe"],
  [/^twilio$/, "twilio"],
  [/^openai$/, "openai"],
  [/^(@anthropic-ai\/sdk|anthropic)$/, "anthropic"],
  [/^resend$/, "resend"],
  [/^(@sendgrid\/mail|sendgrid)$/, "sendgrid"],
  [/^(@slack\/(web-api|webhook)|slack[-_]sdk)$/, "slack"],
  [/^firebase-admin$/, "firebase"],
  [/^(@supabase\/supabase-js|supabase)$/, "supabase"],
  [/^algoliasearch$/, "algolia"],
  [/^(@aws-sdk\/client-.+|boto3|aws-sdk)$/, "aws"],
  [/^(@google-cloud\/.+|google-cloud-.+)$/, "google cloud"],
  [/^(@sentry\/.+|sentry-sdk)$/, "sentry"],
  [/^(plaid|plaid-python)$/, "plaid"],
  [/^auth0$/, "auth0"],
  [/^contentful$/, "contentful"],
];

/** api.stripe.com is also "stripe" and "stripe.com" in a sentence. @param {string} host */
const termsFor = (host) => {
  const parts = host.split(".");
  const second = parts.length > 2 && /^(co|com|org|net|gov|ac)$/.test(parts.at(-2) ?? "") ? 3 : 2;
  return [host, parts.slice(-second).join("."), ...usable([parts.at(-second)])];
};

/** @param {string} text */
const hosts = (text) =>
  [...text.matchAll(URL_IN_CODE)]
    .map((m) => ({ host: m[1].toLowerCase(), path: m[2] }))
    .filter(({ host }) => IS_A_SERVICE.test(host) || !NOT_A_SERVICE.some((r) => r.test(host)));

/** Is this a kind of file that can hold an address the code uses? @param {ChangedFile} f */
const canCall = (f) => FILES.test(f.ext || f.base.replace(/^\./, "").split(".")[0]) && !isTest(f) && !isDoc(f);

/** @type {Detector} */
export const service = (files, ctx = {}) => {
  const relevant = files.filter(canCall);
  const known = new Set(
    relevant.flatMap((f) => f.lines.filter((l) => l.type !== "+").flatMap((l) => hosts(l.text).map((h) => h.host))),
  );
  /** @type {Finding[]} */
  const found = [];
  for (const file of relevant) {
    file.lines.forEach((line, i) => {
      if (line.type !== "+" || isComment(line.text, file.ext) || /\b(href|src)\s*=/.test(line.text)) return;
      const text = withoutComment(line.text, file.ext);
      const near = file.lines
        .slice(Math.max(0, i - 2), i + 1)
        .filter((l) => l.type !== "-" && !isComment(l.text, file.ext))
        .map((l) => withoutComment(l.text, file.ext))
        .join("\n");
      for (const { host, path } of hosts(text)) {
        const called =
          CALLS.test(near) ||
          (ADDRESS.test(text) && !OWN_ADDRESS.test(text)) ||
          API_LOOK.test(host) ||
          API_LOOK.test(path);
        if (called && !known.has(host)) {
          found.push({ does: "calls", name: host, path: file.path, line: line.n, terms: termsFor(host) });
        }
      }
    });
  }
  for (const d of ctx.found?.dependency ?? []) {
    const client = CLIENTS.find(([name]) => name.test(d.name));
    if (client && !found.some((f) => f.terms.includes(client[1]))) {
      found.push({
        does: "adds a client for",
        name: d.name,
        path: d.path,
        line: d.line,
        terms: [...d.terms, client[1]],
      });
    }
  }
  return unique(found);
};
