/** Every chart draws the rows it is given, and nothing it was not given.  */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeElement, runFrames } from "./dom.mjs";
import { checkLog, draw, mount, rowsOf, scaled, seed, texts } from "./draw.mjs";

const { CHART_REGISTRY } = await import("../src/index.ts");

test("a chart without data says so and draws no marks", () => {
  for (const entry of CHART_REGISTRY) {
    const chart = mount(entry);
    assert.equal(chart.data.length, 0, entry.key);
    assert.deepEqual(texts(draw(chart)), ["No data"], entry.key);
    assert.equal(chart.streamable, false, entry.key);
    chart.destroy();
  }
});

test("sample rows draw with finite numbers inside the canvas", () => {
  for (const entry of CHART_REGISTRY) {
    seed(entry.key.length * 101 + 7);
    const chart = mount(entry, { sample: true });
    assert.ok(chart.data.length > 0, entry.key);
    checkLog(draw(chart), entry.key);
    chart.destroy();
  }
});

test("data, setData, and JSON rows draw the same picture", () => {
  for (const entry of CHART_REGISTRY) {
    const rows = rowsOf(entry);
    const first = mount(entry, { data: rows });
    const second = mount(entry);
    second.setData(rows);
    assert.deepEqual(draw(second), draw(first), entry.key);
    second.setData([]);
    assert.deepEqual(texts(draw(second)), ["No data"], entry.key);
    first.destroy();
    second.destroy();
  }
});

test("other rows give another picture", () => {
  for (const entry of CHART_REGISTRY) {
    const chart = mount(entry, { data: rowsOf(entry) });
    const before = draw(chart);
    const rows = rowsOf(entry);
    chart.setData(
      rows.length > 1
        ? rows.slice(0, Math.ceil(rows.length / 2))
        : [{ ...rows[0], value: rows[0].value / 2 }],
    );
    assert.notDeepEqual(draw(chart), before, entry.key);
    chart.destroy();
  }
});

test("scales follow large and small values", () => {
  for (const entry of CHART_REGISTRY) {
    for (const by of [4000, 0.002]) {
      const rows = rowsOf(entry).map((row) => scaled(row, by));
      const chart = mount(entry, { data: rows });
      checkLog(draw(chart), `${entry.key} × ${by}`);
      chart.destroy();
    }
  }
});

test("the rows stay as the caller passed them", () => {
  for (const entry of CHART_REGISTRY) {
    const rows = rowsOf(entry);
    const copy = structuredClone(rows);
    const chart = mount(entry, { data: rows });
    draw(chart);
    assert.deepEqual(rows, copy, entry.key);
    chart.destroy();
  }
});

test("sample charts take streamed rows", () => {
  for (const entry of CHART_REGISTRY) {
    seed(entry.key.length * 101 + 7);
    const chart = new entry.Ctor(new FakeElement("div"), { sample: true });
    if (chart.streamable) for (let i = 0; i < 60; i++) chart.addData();
    assert.ok(chart.data.length <= 600, `${entry.key} grows without a cap`);
    chart.bumpData();
    checkLog(draw(chart), `${entry.key} after a stream`);
    chart.destroy();
  }
});

test("options reach the canvas, the legend, and the tooltip", () => {
  const line = CHART_REGISTRY.find((entry) => entry.key === "line");
  const chart = mount(line, {
    data: [
      { label: "Mon", values: [12, -4] },
      { label: "Tue", values: [18, 6] },
    ],
    series: ["Paid", "Free"],
    yDomain: [-10, 30],
    format: (value) => `${value} €`,
    tooltip: (row) => ({ title: `Day ${row.label}` }),
  });
  const words = texts(draw(chart));
  for (const word of ["Mon", "Tue", "30 €", "-10 €"]) assert.ok(words.includes(word), `${word} in ${words}`);
  assert.match(chart.legend.textContent, /Paid\s+Free/);
  chart.canvas.fire("pointermove", { clientX: 48, clientY: 113 });
  assert.match(document.body.textContent, /Day Mon/);
  assert.match(document.body.textContent, /Paid: 12 €/);
  chart.destroy();
  runFrames(3);
});

test("long value labels widen the left margin", () => {
  const entry = CHART_REGISTRY.find((item) => item.key === "grouped");
  const chart = mount(entry, { data: rowsOf(entry), format: (value) => `${value} Euro per year` });
  const labels = draw(chart).filter(([name, text]) => name === "fillText" && /Euro/.test(text));
  for (const [, text, x] of labels)
    assert.ok(x - text.length * 6 >= 0, `${text} starts at ${x - text.length * 6}`);
  chart.options.format = undefined;
  draw(chart);
  assert.equal(chart.pad.left, 44);
  chart.destroy();
});
