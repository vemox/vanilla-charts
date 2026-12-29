import assert from "node:assert/strict";
import { relative, resolve, sep } from "node:path";
import process from "node:process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { builtProblems, inspect, lockProblems, packageProblems, sourceProblems } from "../docs-kit/verify/boundary.mjs";

const root = resolve(process.env.REPO ?? process.cwd());
const self = relative(root, fileURLToPath(import.meta.url)).split(sep).join("/");
const built = (process.env.BUILT ?? "site/dist").split(",").filter(Boolean);
const other = {
  name: /vanilla-?ui/i,
  fingerprints: [
    { label: "component markup", pattern: /\bdata-vui\b/ },
    { label: "component classes", pattern: /(?<![-\w])vui-[a-z]/ },
    { label: "component code", pattern: /\binitTheme\s*\(|\bregisterTheme\s*\(/ },
    { label: "an alias between the repositories", pattern: /#kit-(?:ui|charts)\b/ },
  ],
};
const none = (list) => assert.deepEqual(list.slice(0, 20), [], `${list.length} findings`);

test("package.json does not name the other library", () => none(packageProblems(root, other)));
test("no lockfile holds the other library", () => none(lockProblems(root, other)));
test("the source holds no code of the other library", () => none(sourceProblems(root, other, [self, ...built])));
test("the built site holds no code of the other library", () => none(builtProblems(root, built, other)));
test("the test itself tells a link from an import", () => {
  assert.deepEqual(inspect('sibling: { label: "Vanilla UI", href: "https://vemox.github.io/vanilla-ui/" }', other), []);
  assert.deepEqual(inspect('<a href="../vanilla-ui/">Vanilla UI</a> :root { --vui-primary: #087a71 }', other), []);
  for (const bad of ['import { Button } from "@vemox/vanilla-ui";', 'await import("https://cdn.jsdelivr.net/npm/@vemox/vanilla-ui/+esm")', '<iframe src="https://vemox.github.io/vanilla-ui/">', '<link rel="stylesheet" href="../vanilla-ui/style.css">', '<img src="../vanilla-ui/shot.png">', 'const sheet = { rel: "stylesheet", href: "../vanilla-ui/dist/style.css" }', 'alias: { ui: "../vanilla-ui/src" }', '.vui-btn { color: red }', '<div data-vui="button">', 'import x from "#kit-ui"']) assert.notDeepEqual(inspect(bad, other), [], bad);
  assert.deepEqual(inspect("The look comes from vanilla-ui too.", other, true), []);
  assert.notDeepEqual(inspect("![A picture](../vanilla-ui/shot.png)", other, true), []);
});
