import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const root = new URL("../site/public/", import.meta.url);

function redirect(page, hash) {
  const script = /<script>([\s\S]+?)<\/script>/.exec(readFileSync(new URL(page, root), "utf8"))[1];
  let target = "";
  vm.runInNewContext(script, { location: { hash, replace: (address) => (target = address) } });
  return target;
}

test("links to the old docs page reach the guides and the changelog", () => {
  assert.equal(redirect("docs.html", ""), "./index.html#/guides/guide");
  assert.equal(redirect("docs.html", "#charts"), "./index.html#/guides/charts");
  assert.equal(redirect("docs.html", "#css-variables/examples"), "./index.html#/guides/css-variables/examples");
  assert.equal(redirect("docs.html", "#changelog"), "./index.html#/changelog");
});

test("links to the old studio keep their style", () => {
  assert.equal(redirect("studio.html", ""), "./index.html#/studio");
  assert.equal(redirect("studio.html", "#style=WyJSb3NlIl0"), "./index.html#/studio/WyJSb3NlIl0");
});
