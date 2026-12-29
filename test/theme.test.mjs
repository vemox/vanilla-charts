import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { setPlugin } from "../site/docs-kit/plugin.js";
import { decode, encode, importText } from "../site/docs-kit/studio/codec.js";
import { auditAll, build, DEFAULTS, derive, surprise } from "../site/docs-kit/studio/model.js";
import {
  auditPart,
  chartValues,
  NAMES,
  repairPart,
  repairsOf,
  sanitizePart,
  surprisePart,
  validSetting,
  withPart,
  withSetting,
} from "../site/src/studio/part.ts";
import { toCss } from "../site/src/studio/export.ts";
import { ADAPTER, PALETTE } from "../site/src/studio/palette.ts";
import { BY_NAME } from "../site/src/studio/settings.ts";

setPlugin({
  id: "charts",
  engine: {
    sanitize: sanitizePart,
    audit: auditPart,
    repair: repairPart,
    repairs: repairsOf,
    surprise: surprisePart,
  },
  importVariable: (state, name, value, schemes) =>
    !BY_NAME.has(name.slice(9))
      ? null
      : !validSetting(name.slice(9), value)
        ? false
        : (BY_NAME.get(name.slice(9)).kind === "color" ? schemes : ["all"]).reduce(
            (next, scheme) => withSetting(next, name.slice(9), value, scheme),
            state,
          ),
});
const failing = (state, built) => auditAll(state, built).filter((row) => row.ok === false);

test("the palette in chart-theme.css is the one the studio starts from", () => {
  const css = readFileSync(new URL("../site/src/chart-theme.css", import.meta.url), "utf8");
  for (const scheme of ["light", "dark"])
    PALETTE[scheme].forEach((colour, i) => assert.ok(css.includes(`--charts-series-${i + 1}: ${colour};`)));
  // The adapter names the studio's tokens. The page itself only carries the `--dk-*` copies of them.
  for (const [name, source] of Object.entries(ADAPTER))
    assert.ok(css.includes(`${name}: var(${source.replace("--vui-", "--dk-")});`), name);
});
test("the default palette passes for four kinds of colour vision", () =>
  assert.deepEqual(failing(DEFAULTS, build(DEFAULTS)), []));
test("200 surprise themes pass after repair", () => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 200; i += 1) {
    const { state, built } = derive(surprise(DEFAULTS, {}, random));
    assert.deepEqual(failing(state, built), []);
  }
});
test("links and exports keep the chart settings", () => {
  const state = withSetting(
    withPart({ ...DEFAULTS, primary: "#a13d63" }, { harmony: "triad" }),
    "line-width",
    "2.5px",
    "light",
  );
  assert.deepEqual(decode(encode(state)), state);
  const css = toCss(state);
  assert.ok(css.includes("--charts-line-width: 2.5px;"));
  assert.ok(!css.includes("--vui-"));
  const back = importText(DEFAULTS, css).state;
  assert.deepEqual(
    NAMES.map((name) => chartValues(back, build(back)).dark[name]),
    NAMES.map((name) => chartValues(state, build(state)).dark[name]),
  );
});
test("unsafe values are refused", () =>
  assert.ok(importText(DEFAULTS, ".a{--charts-shadow:url(//x)}").refused.includes("--charts-shadow")));
