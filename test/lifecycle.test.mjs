/** What a chart does around its drawing: input, tooltips, new rows, errors. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeElement, runFrames, size } from "./dom.mjs";

const { CHART_REGISTRY, DARK_THEME, Engine, LineChart, resolveTheme } = await import("../src/index.ts");

const rows = ["Mon", "Tue", "Wed"].map((label, i) => ({ label, values: [10 + i * 5] }));
const mount = (options = { data: rows }) => {
  const host = new FakeElement("div");
  const chart = new LineChart(host, options);
  runFrames(2);
  return { host, chart };
};
const press = (chart, key, more = {}) => {
  let kept = false;
  chart.canvas.fire("keydown", { key, preventDefault: () => (kept = true), ...more });
  return kept;
};
/** Pointer on the first mark. */
const point = (chart, type = "pointermove", more = {}) => {
  const height = size.h - chart.pad.top - chart.pad.bottom;
  const y = chart.pad.top + height * (1 - chart.valueScale([0, 20], 1.05).at(10));
  chart.canvas.fire(type, { clientX: chart.pad.left, clientY: y, pointerType: "mouse", ...more });
};
const open = () =>
  document.body.children.some((el) => el.className === "cc-tooltip" && el.classList.contains("cc-show"));

test("the page keeps its own shortcuts", () => {
  const { chart } = mount();
  assert.equal(press(chart, "Escape"), false, "Escape closes a dialog around the chart");
  assert.equal(press(chart, "ArrowLeft", { altKey: true }), false, "Alt+Left goes back");
  assert.equal(press(chart, "a"), false);
  assert.equal(chart.hoverIdx, -1);
  chart.destroy();
});

test("arrow keys start at the first or last mark and announce it", () => {
  const { chart, host } = mount();
  assert.equal(press(chart, "ArrowRight"), true);
  assert.equal(chart.hoverIdx, 0);
  assert.match(host.textContent, /Mon, 10/);
  assert.equal(press(chart, "Escape"), true);
  assert.equal(open(), false);
  press(chart, "ArrowLeft");
  assert.equal(chart.hoverIdx, 2);
  chart.canvas.fire("blur");
  assert.equal(open(), false);
  chart.destroy();
});

test("the tooltip follows new rows under a resting pointer", () => {
  const { chart } = mount();
  point(chart);
  assert.equal(chart.hoverIdx, 0);
  chart.setData(rows.map((row) => ({ ...row, label: `${row.label} new` })));
  runFrames(2);
  assert.equal(chart.hoverIdx, 0);
  assert.match(document.body.textContent, /Mon new/);
  chart.setData([]);
  runFrames(2);
  assert.equal(open(), false);
  chart.destroy();
});

test("a chart closes only its own tooltip", () => {
  const { chart } = mount();
  const other = mount().chart;
  point(chart);
  other.destroy();
  assert.equal(open(), true);
  chart.destroy();
  assert.equal(open(), false);
});

test("a touch keeps the tooltip open until the next one", () => {
  const { chart } = mount();
  point(chart, "pointerdown", { pointerType: "touch" });
  chart.canvas.fire("pointerleave", { pointerType: "touch" });
  assert.equal(open(), true);
  document.fire("pointerdown", { target: document.body });
  assert.equal(open(), false);
  chart.destroy();
});

test("bad rows throw and leave nothing behind", () => {
  const host = new FakeElement("div");
  const before = Engine.charts.length;
  for (const { Ctor } of CHART_REGISTRY) assert.throws(() => new Ctor(host, { data: [1] }), TypeError);
  assert.equal(host.children.length, 0);
  assert.equal(Engine.charts.length, before);
});

test("rows can be added to a frozen array", () => {
  const frozen = Object.freeze(rows.slice());
  const { chart } = mount({ data: frozen });
  chart.appendData({ label: "Thu", values: [4] });
  runFrames(2);
  assert.equal(chart.data.length, 4);
  assert.equal(frozen.length, 3);
  chart.destroy();
});

test("themes survive unknown names and keep the chart's font", () => {
  assert.deepEqual(resolveTheme("sepia"), DARK_THEME);
  assert.equal(resolveTheme({ bg: undefined }).bg, DARK_THEME.bg);
  const { chart } = mount({ data: rows, fontSize: 15 });
  chart.setTheme("light");
  assert.equal(chart.theme.fontSize, 15);
  chart.destroy();
});

test("one chart that fails does not stop the others", () => {
  const seen = [];
  const previous = Engine.onError;
  Engine.onError = (error, _chart, phase) => seen.push(`${phase}: ${error.message}`);
  const broken = mount({
    data: rows,
    format: () => {
      throw new Error("no");
    },
  }).chart;
  const fine = mount().chart;
  fine.setData(rows);
  runFrames(2);
  assert.deepEqual(seen, ["render: no"]);
  assert.equal(fine.dirty, false);
  Engine.onError = previous;
  broken.destroy();
  fine.destroy();
});

test("charts that were never on screen are drawn for print", () => {
  const { chart } = mount();
  chart.visible = false;
  chart.setData(rows);
  runFrames(2);
  assert.equal(chart.dirty, true);
  window.fire("beforeprint");
  assert.equal(chart.dirty, false);
  chart.destroy();
});

test("a wrong index does not build a billion cells", () => {
  for (const [key, row] of [
    ["cohortretention", { cohort: "A", period: 1e9, value: 5 }],
    ["alluvial", { stage: 1e9, source: "a", target: "b", value: 5 }],
  ]) {
    const { Ctor } = CHART_REGISTRY.find((entry) => entry.key === key);
    const chart = new Ctor(new FakeElement("div"), { data: [row] });
    chart.render();
    chart.destroy();
  }
});

test("every chart draws on a tiny card", () => {
  const { w, h } = size;
  for (const [tw, th] of [
    [2, 2],
    [14, 12],
    [90, 40],
  ]) {
    Object.assign(size, { w: tw, h: th });
    for (const { Ctor, key } of CHART_REGISTRY) {
      const chart = new Ctor(new FakeElement("div"), { sample: true });
      assert.doesNotThrow(() => chart.render(), `${key} at ${tw} × ${th}`);
      chart.destroy();
    }
  }
  Object.assign(size, { w, h });
});
