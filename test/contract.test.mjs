/** Every chart draws the rows it is given, and nothing it was not given.  */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeElement, runFrames, size } from "./dom.mjs";

const { CHART_REGISTRY, Engine } = await import("../src/index.ts");
const errors = [];
Engine.onError = (error) => errors.push(error);

/** Same random numbers for every chart, so two charts can be compared. */
function seed(value) {
  let state = value;
  Math.random = () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function mount(entry, options) {
  const chart = new entry.Ctor(new FakeElement("div"), options);
  chart.visible = true;
  chart.streamable = false;
  return chart;
}

/** Draw until a simulation or easing has settled, then record one clean frame. */
function draw(chart) {
  for (let i = 0; i < 900 && (i < 2 || chart.simActive); i++) {
    chart.render();
    chart.tick(0);
  }
  chart.ctx.log.length = 0;
  chart.render();
  return chart.ctx.log.slice();
}

const texts = (log) => log.filter(([name]) => name === "fillText").map(([, text]) => String(text));
const bad = /undefined|NaN|null|\[object|Infinity/;

/** Marks far outside the canvas mean a scale that did not follow the data. */
function checkLog(log, where, room = 60) {
  assert.ok(log.length > 6, `${where}: drew nothing`);
  for (const call of log) {
    for (const value of call.slice(1)) {
      if (typeof value === "number") assert.ok(Number.isFinite(value), `${where}: ${call.join(" ")}`);
    }
  }
  for (const text of texts(log)) assert.ok(!bad.test(text), `${where}: text "${text}"`);
  for (const [name, x, y] of log) {
    if (!["moveTo", "lineTo", "arc", "fillRect"].includes(name)) continue;
    assert.ok(x >= -room && x <= size.w + room, `${where}: ${name} x=${x}`);
    assert.ok(y >= -room && y <= size.h + room, `${where}: ${name} y=${y}`);
  }
}

/** Multiply every measured number. Counters, indexes, and ready-made shares stay as they are. */
const KEEP = new Set(["period", "stage", "day", "week", "t", "count", "height", "ranks"]);
function scaled(value, by, key) {
  if (typeof value === "number") return KEEP.has(key) ? value : value * by;
  if (Array.isArray(value)) return value.map((item) => (key === "ranks" ? item : scaled(item, by, key)));
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scaled(v, by, k)]));
  return value;
}

const rowsOf = (entry) => {
  seed(entry.key.length * 101 + 7);
  const chart = mount(entry, { sample: true });
  const rows = JSON.parse(JSON.stringify(chart.data));
  chart.destroy();
  return rows;
};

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

test("missing fields do not throw or draw at NaN", () => {
  errors.length = 0;
  const failed = [];
  for (const entry of CHART_REGISTRY) {
    for (const rows of [
      [{}],
      [{}, {}, {}],
      [{ label: "A", value: null }, { label: "B" }, { x: "C", y: null, values: [null, 2] }],
    ]) {
      const chart = mount(entry, { data: rows });
      try {
        for (const text of texts(draw(chart))) assert.ok(!bad.test(text), `text "${text}"`);
        for (let x = 20; x < size.w; x += 60) chart.canvas.fire("pointermove", { clientX: x, clientY: 130 });
      } catch (error) {
        failed.push(
          `${entry.key} with ${JSON.stringify(rows)}: ${error.stack.split("\n").slice(0, 2).join(" ")}`,
        );
      }
      chart.destroy();
    }
  }
  assert.deepEqual([...failed, ...errors.map(String)], []);
});

test("NaN and Infinity count as missing", () => {
  const failed = [];
  for (const entry of CHART_REGISTRY) {
    const pictures = [null, NaN, Infinity, -Infinity].map((gap) => {
      seed(entry.key.length * 101 + 7);
      const chart = mount(entry, { sample: true });
      const rows = JSON.parse(JSON.stringify(chart.data));
      chart.destroy();
      let at = 0;
      const punch = (value) => {
        if (typeof value === "number") return at++ % 5 === 2 ? gap : value;
        if (Array.isArray(value)) return value.map(punch);
        if (value && typeof value === "object")
          return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, punch(item)]));
        return value;
      };
      const other = mount(entry, { data: rows.map(punch) });
      try {
        return JSON.stringify(draw(other));
      } catch (error) {
        return String(error.stack).split("\n").slice(0, 3).join(" ");
      } finally {
        other.destroy();
      }
    });
    if (new Set(pictures).size > 1 || !pictures[0].startsWith("[")) {
      failed.push(
        `${entry.key}: ${pictures.map((p) => p.slice(0, 160)).find((p) => !p.startsWith("[")) ?? ""}`,
      );
    }
  }
  assert.deepEqual(failed, []);
});

test("every chart answers a pointer with a readable tooltip", () => {
  errors.length = 0;
  const failed = [];
  for (const entry of CHART_REGISTRY) {
    const chart = mount(entry, { data: rowsOf(entry) });
    draw(chart);
    const seen = new Set();
    for (let y = 4; y < size.h && seen.size < 6; y += 5) {
      for (let x = 4; x < size.w && seen.size < 6; x += 7) {
        chart.canvas.fire("pointermove", { clientX: x, clientY: y });
        if (chart.hoverIdx >= 0) seen.add(document.body.textContent);
      }
    }
    if (seen.size === 0) failed.push(`${entry.key}: no hover`);
    for (const text of seen)
      if (!text.trim() || bad.test(text)) failed.push(`${entry.key}: tooltip "${text}"`);
    chart.canvas.fire("pointerleave");
    chart.destroy();
  }
  assert.deepEqual([...failed, ...errors.map(String)], []);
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
  assert.equal(chart.pad.left, 48);
  chart.destroy();
});
