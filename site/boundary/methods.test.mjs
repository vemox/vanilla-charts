import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("every method in the chart pages exists on the chart base class", () => {
  const base = read("src/chart-base.ts");
  const listed = [...read("site/src/item-page.ts").matchAll(/\bmethod\("(\w+)\(/g)].map(([, name]) => name);
  assert.ok(listed.length > 0);
  assert.deepEqual(
    listed.filter((name) => !new RegExp(`^  ${name}\\(`, "m").test(base)),
    [],
  );
});
