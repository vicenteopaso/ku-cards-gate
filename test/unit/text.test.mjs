import assert from "node:assert/strict";
import test from "node:test";

import { code, command, inert, oneLine, quote, redact, visible } from "../../src/domain/text.mjs";

test("REQ-0006-01: nothing that means something to Markdown, HTML or GitHub survives", () => {
  const hostile = `<img src=x onerror=alert(1)> <!-- --> [click](https://evil.test) ![x](y) @octocat #12 acme/app#3 GH-4 **bold** \`x\` | a | $x$ www.evil.test`;
  const out = inert(hostile);
  assert.doesNotMatch(out, /[<>[\]*`|$_\\~]/);
  assert.doesNotMatch(out.replace(/&#\d+;/g, ""), /[&#]/, "only character references are left");
  assert.match(out, /@\u200boctocat/); // a mention needs the name right after the sign
  assert.match(out, /&#35;\u200b12/);
  assert.match(out, /:\u200b\/\/evil/);
  assert.match(out, /www\u200b\.evil/);
});

test("REQ-0006-01: a quote stays one quote, whatever the answer contains", () => {
  const out = quote("line one\n\n# not a heading\n</td></table>\n```\ncode\n```\n- item\r\nuses `a<b>` and `x");
  assert.equal(out.split("\n").length, 1);
  assert.ok(out.startsWith("> line one<br>&#35; not a heading<br>"));
  assert.match(out, /• item/);
  assert.ok(out.endsWith("<br>uses `a<b>` and &#96;x"), out);
  assert.deepEqual(
    out
      .replace(/`[^`]+`/g, "")
      .match(/<[^>]+>/g)
      .filter((t) => t !== "<br>"),
    [],
  );
});

test("REQ-0004-07: long answers are cut, by characters and by lines", () => {
  assert.match(quote("a".repeat(700)), /^> a{600} … \(the rest is in the description\)$/);
  assert.match(quote(Array(20).fill("x").join("\n")), /^> x(<br>x){7} … /);
});

test("REQ-0001-04, REQ-0006-01: invisible characters and text direction tricks are removed", () => {
  assert.equal(visible("a\u202eb\u200bc\u0007d\u{e0041}"), "abcd");
});

test("REQ-0006-03: secrets are hidden, ordinary long words are not", () => {
  const token = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("_");
  for (const s of [
    token,
    `AKIA${"ABCDEFGH12345678"}`,
    ["sk", "proj", "abcdEFGH1234abcdEFGH1234"].join("-"),
    "https://me:hunter2@host.test",
    "Zm9vYmFy1a2b3c4d5e6f7g8h9i0jKLMN",
  ]) {
    assert.match(redact(`key ${s} end`), /\[hidden\]/, s);
  }
  for (const s of [
    "test_rounds_half_cents_down_for_every_currency_2026",
    "3d3c42e5aac5ba805825da76410c181273ba90b1",
    "com.fasterxml.jackson.core:jackson-databind",
  ]) {
    assert.equal(redact(s), s);
  }
});

test("REQ-0006-02: text cannot start a workflow command or leave its own", () => {
  const out = command("error", { title: "a:b,c" }, "x\n::set-env name=PATH::evil\r100%");
  assert.equal(out.split("\n").length, 1);
  assert.equal(out, "::error title=a%3Ab%2Cc::x%0A::set-env name=PATH::evil%0D100%25");
  assert.equal(oneLine("a\n::error::b"), "a ::error::b");
});

test("REQ-0006-01: names from the diff are shown as code and cut", () => {
  assert.equal(code("@scope/pkg"), "`@scope/pkg`");
  assert.equal(code("a`b``c"), "``` a`b``c ```");
  assert.equal(code(" \u200b"), "`(no name)`");
  for (const line of ["- a", "+ a", "1. a", "1) a", "=== a", "# a"]) assert.match(inert(line), /^\d?&#\d+;/, line);
  assert.ok(code("x".repeat(200)).length < 110);
});
