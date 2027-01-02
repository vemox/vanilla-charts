/** The hover mark, as code sees and clears it. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FakeElement, runFrames } from "./dom.mjs";

const { LineChart } = await import("../src/index.ts");

const rows = Array.from({ length: 20 }, (_, i) => ({ label: `r${i}`, y: 10 + (i % 7) }));

test("clearHover removes the mark that the pointer left behind", () => {
  const chart = new LineChart(new FakeElement("div"), { data: rows });
  runFrames(60);
  chart.canvas.fire("pointermove", { pointerType: "mouse", clientX: chart.w / 2, clientY: chart.h / 2 });
  assert.ok(chart.hoverIdx >= 0);
  chart.clearHover();
  assert.deepEqual([chart.hoverIdx, chart.hit, chart.mx], [-1, null, -1]);
  chart.setData(rows.slice());
  runFrames(60);
  assert.equal(chart.hoverIdx, -1, "new rows do not bring it back");
  chart.destroy();
  chart.clearHover();
});

test("the overview strip takes a line of its own before it gets too narrow", () => {
  const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
  const rule = (selector) => css.slice(css.indexOf(`\n${selector} {`)).split("}")[0];
  assert.match(rule(".cc-zoom"), /flex-wrap: wrap;/);
  assert.match(rule(".cc-zoom-track"), /flex: 1 1 200px;/);
});
