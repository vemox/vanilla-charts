import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../src/charts");
const files = readdirSync(dir).filter((name) => name.endsWith(".ts"));

/** Offending lines as `file:line  text`. */
function scan(pattern) {
  const hits = [];
  for (const name of files) {
    readFileSync(join(dir, name), "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (pattern.test(line)) hits.push(`${name}:${i + 1}  ${line.trim().slice(0, 120)}`);
      });
  }
  return hits;
}

describe("charts paint from the theme", () => {
  it("reads every chart file", () => {
    assert.ok(files.length >= 128, `only ${files.length} files`);
  });
  it("has no literal color", () => {
    assert.deepEqual(scan(/["'`:]#[0-9a-fA-F]{3,8}\b|rgba?\(\s*[0-9]|["'`]rgba?\(|hsla?\(/), []);
  });
  it("has no hard-coded canvas font", () => {
    assert.deepEqual(scan(/\d+px\s+(?:"|'|Inter|[A-Z][a-z]+,)|sans-serif/), []);
  });
});

describe("the CSS reference", () => {
  const root = join(dir, "../..");
  const read = (path) => readFileSync(join(root, path), "utf8");
  // `--charts-tooltip-*` in a comment is a family of names, and so is the series.
  const names = (text) =>
    new Set((text.match(/--charts-[a-z0-9-]+\*?/g) ?? []).filter((name) => !/-series-|[-*]$/.test(name)));
  const used = names(read("src/style.css") + read("src/css-theme.ts"));
  const told = names(read("docs/css-variables.md"));

  it("lists every variable that the code reads", () => {
    assert.deepEqual(
      [...used].filter((name) => !told.has(name)),
      [],
    );
  });
  it("has a control in the style studio for each of them", async () => {
    const { SETTINGS } = await import("../site/src/studio/settings.ts");
    const offered = new Set(SETTINGS.map(({ name }) => `--charts-${name}`));
    assert.deepEqual([...told].filter((name) => !offered.has(name)), []);
    assert.equal(offered.size, SETTINGS.length);
    // The page and the docs name the number.
    assert.equal(SETTINGS.length, 130);
  });
  it("lists no variable that nothing reads", () => {
    assert.deepEqual(
      [...told].filter((name) => !used.has(name)),
      [],
    );
  });
});
