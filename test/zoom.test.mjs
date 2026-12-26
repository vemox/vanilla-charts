/** Views, gestures, long arrays, and motion on a mounted chart. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeElement, runFrames } from "./dom.mjs";

const { AreaChart, buildIndex, CandleChart, CHART_REGISTRY, Engine, GradientBarChart, LineChart, PieChart } =
  await import("../src/index.ts");

const rows = (count) => Array.from({ length: count }, (_, i) => ({ label: `r${i}`, y: 10 + (i % 7) }));
const mount = (Chart, options) => {
  const chart = new Chart(new FakeElement("div"), options);
  runFrames(60);
  return chart;
};
const find = (el, name) => {
  if (el.className === name) return el;
  for (const child of el.children) {
    const hit = find(child, name);
    if (hit) return hit;
  }
  return null;
};
const key = (chart, name, more = {}) => chart.canvas.fire("keydown", { key: name, ...more });
/** A drag across shares `a` to `b` of the plot. */
const drag = (chart, a, b, more = {}) => {
  const { left, right } = chart.pad;
  const at = (share) => left + share * (chart.w - left - right);
  const event = { pointerId: 1, pointerType: "mouse", button: 0, clientY: 60, ...more };
  chart.canvas.fire("pointerdown", { ...event, clientX: at(a) });
  chart.canvas.fire("pointermove", { ...event, clientX: at((a + b) / 2) });
  chart.canvas.fire("pointermove", { ...event, clientX: at(b) });
  chart.canvas.fire("pointerup", { ...event, clientX: at(b) });
};

test("a drag zooms into the marked rows", () => {
  const seen = [];
  const chart = mount(LineChart, { data: rows(101), zoom: true, onZoom: (view) => seen.push(view) });
  assert.deepEqual(chart.view, { from: 0, to: 100 });
  drag(chart, 0.2, 0.6);
  assert.deepEqual(chart.view, { from: 20, to: 60 });
  assert.deepEqual(seen.at(-1), { from: 20, to: 60 });
  drag(chart, 0.5, 0.25, { shiftKey: true });
  assert.deepEqual(chart.view, { from: 30, to: 70 }, "Shift moves the view");
  chart.canvas.fire("dblclick");
  assert.deepEqual(chart.view, { from: 0, to: 100 });
  chart.destroy();
});

test("the wheel zooms only with Ctrl or ⌘, unless asked for", () => {
  const chart = mount(LineChart, { data: rows(1001), zoom: true });
  let kept = false;
  const wheel = (target, more) =>
    target.canvas.fire("wheel", {
      deltaX: 0,
      deltaY: -100,
      deltaMode: 0,
      clientX: 300,
      preventDefault: () => (kept = true),
      ...more,
    });
  wheel(chart, {});
  assert.equal(kept, false, "the page scrolls");
  assert.deepEqual(chart.view, { from: 0, to: 1000 });
  wheel(chart, { ctrlKey: true });
  assert.equal(kept, true);
  assert.ok(chart.view.to - chart.view.from < 1000);
  chart.destroy();
  const free = mount(LineChart, { data: rows(1001), zoom: { wheel: true } });
  wheel(free, {});
  assert.ok(free.view.to < 1000 || free.view.from > 0);
  free.destroy();
});

test("two fingers zoom", () => {
  const chart = mount(LineChart, { data: rows(1001), zoom: true });
  const touch = (type, pointerId, clientX) =>
    chart.canvas.fire(type, { pointerId, clientX, clientY: 50, pointerType: "touch", button: 0 });
  touch("pointerdown", 1, 250);
  touch("pointerdown", 2, 350);
  touch("pointermove", 1, 200);
  touch("pointermove", 2, 400);
  const { from, to } = chart.view;
  assert.ok(Math.abs(to - from - 500) < 3, `${to - from} rows after doubling the distance`);
  touch("pointerup", 1, 200);
  touch("pointerup", 2, 400);
  chart.destroy();
});

test("keys zoom, move, and step through the rows in view", () => {
  const chart = mount(LineChart, { data: rows(101), zoom: true });
  key(chart, "+");
  assert.deepEqual(chart.view, { from: 25, to: 75 });
  key(chart, "ArrowRight", { shiftKey: true });
  assert.ok(chart.view.from > 30);
  key(chart, "Home");
  assert.equal(chart.hoverIdx, chart.view.from);
  const { from } = chart.view;
  key(chart, "ArrowLeft");
  assert.ok(chart.view.from < from, "the row before the view comes in");
  key(chart, "0");
  assert.deepEqual(chart.view, { from: 0, to: 100 });
  chart.destroy();
});

test("bars show whole rows and report their place in all rows", () => {
  let place = -1;
  const chart = mount(GradientBarChart, {
    data: rows(40),
    zoom: true,
    tooltip: (row, i) => ((place = i), { title: row.label }),
  });
  chart.zoomTo(10, 19);
  runFrames(120);
  assert.deepEqual(chart.view, { from: 10, to: 19 });
  chart.canvas.fire("pointermove", { clientX: chart.pad.left + 5, clientY: 200, pointerType: "mouse" });
  assert.equal(chart.hoverIdx, 10);
  assert.equal(place, 10);
  assert.match(document.body.textContent, /r10/);
  chart.destroy();
});

test("the view follows new rows only from the last one", () => {
  const chart = mount(LineChart, { data: rows(101), zoom: true });
  chart.zoomTo(80, 100);
  chart.appendData(rows(10));
  runFrames(4);
  assert.deepEqual(chart.view, { from: 90, to: 110 });
  chart.zoomTo(20, 40);
  chart.appendData(rows(10));
  runFrames(4);
  assert.deepEqual(chart.view, { from: 20, to: 40 });
  chart.setData(rows(12));
  assert.deepEqual(chart.view, { from: 0, to: 11 }, "other rows start from the whole");
  chart.destroy();
});

test("the overview strip and its buttons can be left out", () => {
  const full = mount(LineChart, { data: rows(50), zoom: true });
  assert.ok(find(full.card, "cc-zoom-strip"));
  assert.ok(find(full.card, "cc-zoom-buttons"));
  full.destroy();
  const bare = mount(LineChart, { data: rows(50), zoom: { overview: false, buttons: false } });
  assert.equal(find(bare.card, "cc-zoom"), null);
  bare.zoomTo(3, 20);
  assert.deepEqual(bare.view, { from: 3, to: 20 });
  bare.destroy();
  const none = mount(PieChart, { data: rows(5), zoom: true });
  assert.equal(find(none.card, "cc-zoom"), null, "a pie has nothing to zoom along");
  none.destroy();
});

test("every chart draws a zoomed view, or ignores the option", () => {
  let count = 0;
  for (const { key: name, Ctor } of CHART_REGISTRY) {
    const failed = [];
    const chart = mount(Ctor, { sample: true, zoom: true, onError: (error) => failed.push(error) });
    chart.zoomTo(2, 6);
    runFrames(5);
    if (chart.zoom) count++;
    chart.canvas.fire("pointermove", { clientX: 200, clientY: 150, pointerType: "mouse" });
    runFrames(5);
    assert.deepEqual(failed, [], name);
    chart.destroy();
  }
  assert.equal(count, 22);
});

test("arrays draw like rows, and rows take over again", () => {
  const y = new Float32Array(300_000).map((_, i) => Math.sin(i / 5000) * 10 + 20);
  y[123_456] = 70;
  for (const Chart of [LineChart, AreaChart]) {
    const chart = mount(Chart, { arrays: { y }, zoom: true });
    assert.equal(chart.rowCount, 300_000);
    assert.ok(chart.vertexCount > 100 && chart.vertexCount < 3000, `${chart.vertexCount} points`);
    chart.canvas.fire("pointermove", { clientX: 300, clientY: 100, pointerType: "mouse" });
    assert.match(document.body.textContent, /Mean .* Highest .* Lowest/);
    assert.equal(chart.hit.aggregated, true);
    chart.zoomTo(123_450, 123_460);
    runFrames(200);
    chart.canvas.fire("pointermove", {
      clientX: chart.pad.left + (chart.w - chart.pad.left - chart.pad.right) * 0.6,
      clientY: 100,
      pointerType: "mouse",
    });
    assert.equal(chart.hoverIdx, 123_456);
    assert.match(document.body.textContent, /123,457.*70/);
    assert.throws(() => chart.appendData({ y: 1 }), /setArrays/);
    chart.setData(rows(9));
    assert.equal(chart.rowCount, 9);
    chart.destroy();
  }
});

test("arrays are checked", () => {
  const chart = mount(LineChart, {});
  assert.throws(() => chart.setArrays({}), TypeError);
  assert.throws(() => chart.setArrays({ read: () => null }), /index/);
  assert.throws(() => chart.setArrays({ y: [new Float32Array(3), new Float32Array(4)] }), RangeError);
  chart.setArrays({
    y: [new Float32Array(3), new Float32Array(3)],
    start: Date.UTC(2026, 0, 1),
    step: 1000,
    time: true,
  });
  assert.deepEqual(chart.series, ["Series 1", "Series 2"]);
  chart.destroy();
});

test("rows that stay elsewhere are read when they come into view", async () => {
  const y = new Float32Array(1_000_000).map((_, i) => 50 + (i % 10));
  y[400_005] = 90;
  const asked = [];
  for (const Chart of [LineChart, AreaChart]) {
    asked.length = 0;
    const read = async (from, to, series) => {
      asked.push([from, to, series]);
      return y.slice(from, to);
    };
    const chart = mount(Chart, { zoom: true, animation: false, arrays: { index: buildIndex(y), read } });
    assert.equal(chart.rowCount, 1_000_000);
    assert.equal(asked.length, 0, "the index is enough for the whole series");
    chart.zoomTo(400_000, 400_020);
    runFrames(5);
    assert.ok(asked.length > 0 && asked.length < 4);
    assert.ok(asked.every(([from, to, series]) => to - from <= 32_768 && series === 0));
    assert.ok(Number.isNaN(chart.rowAt(400_005).y), "not here yet");
    await new Promise((done) => setTimeout(done));
    runFrames(5);
    assert.equal(chart.rowAt(400_005).y, 90);
    assert.ok(chart.vertexCount >= 21, "single points once the rows are here");
    const before = asked.length;
    chart.zoomTo(400_002, 400_012);
    runFrames(5);
    assert.equal(asked.length, before, "kept rows are not asked for again");
    chart.canvas.fire("pointermove", {
      pointerType: "mouse",
      clientX: chart.pad.left + 0.3 * (chart.w - chart.pad.left - chart.pad.right),
      clientY: 60,
    });
    assert.equal(chart.hoverIdx, 400_005);
    chart.destroy();
  }
});

test("a reader without rows is not asked again and again", async () => {
  const y = new Float32Array(100_000).fill(5);
  let asked = 0;
  const read = async () => {
    asked++;
    return null;
  };
  const chart = mount(LineChart, { zoom: true, animation: false, arrays: { index: buildIndex(y), read } });
  chart.zoomTo(1000, 1200);
  for (let i = 0; i < 5; i++) {
    runFrames(5);
    await new Promise((done) => setTimeout(done));
  }
  assert.equal(asked, 1);
  chart.destroy();
});

test("a reader may answer with any thenable", async () => {
  const y = new Float32Array(100_000).fill(5);
  const read = (from, to) => ({ then: (done) => done(y.slice(from, to)) });
  const chart = mount(LineChart, { zoom: true, animation: false, arrays: { index: buildIndex(y), read } });
  chart.zoomTo(1000, 1010);
  runFrames(5);
  await new Promise((done) => setTimeout(done));
  runFrames(5);
  assert.equal(chart.rowAt(1005).y, 5);
  chart.destroy();
});

test("a mouse button released outside the plot does not leave a drag behind", () => {
  const chart = mount(LineChart, { data: rows(200), zoom: true, animation: false });
  const at = (x, more) => ({
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    clientX: x,
    clientY: 60,
    ...more,
  });
  chart.canvas.fire("pointerdown", at(chart.pad.left + 2, { buttons: 1 }));
  chart.canvas.fire("pointermove", at(300, { buttons: 0 }));
  chart.canvas.fire("pointermove", at(400, { buttons: 0 }));
  chart.canvas.fire("pointerup", at(400));
  runFrames(60);
  assert.deepEqual(chart.view, { from: 0, to: 199 });
  chart.destroy();
});

test("a reader that fails leaves the range of the rows on screen", async () => {
  const y = new Float32Array(100_000).fill(5);
  const { warn } = console;
  const said = [];
  const asked = [];
  console.warn = (...args) => said.push(args);
  try {
    const chart = mount(LineChart, {
      zoom: true,
      arrays: {
        index: buildIndex(y),
        read: (from) => {
          asked.push(from);
          return Promise.reject(new Error("offline"));
        },
      },
    });
    chart.zoomTo(1000, 1200);
    runFrames(5);
    await new Promise((done) => setTimeout(done));
    runFrames(5);
    assert.ok(chart.vertexCount > 0);
    assert.ok(asked.includes(0), "the page with the rows in view");
    assert.equal(new Set(asked).size, asked.length, "no page is asked for twice");
    assert.equal(said.length, asked.length, "one warning for each failed page");
    chart.destroy();
  } finally {
    console.warn = warn;
  }
});

test("prices zoomed in get an axis that fits them", () => {
  const y = new Float64Array(5000).map((_, i) => 60_000 + (i % 10));
  const chart = mount(LineChart, { arrays: { y }, zoom: true });
  chart.zoomTo(100, 200);
  runFrames(200);
  const labels = chart.ctx.log.slice(-400).filter(([name, text]) => name === "fillText" && /^60/.test(text));
  assert.ok(labels.length > 3, "ticks near 60,000");
  chart.destroy();
});

test("motion can be switched off for a chart, for the page, and by the system", () => {
  const data = rows(8);
  const chart = mount(LineChart, { data });
  assert.ok(chart.timing.enter > 0);
  chart.setAnimation(false);
  assert.equal(chart.timing.enter + chart.timing.update + chart.timing.hover, 0);
  assert.ok("data-still" in chart.card.attributes);
  chart.setAnimation({ enter: 50 });
  assert.equal(chart.timing.enter, 50);
  Engine.animation = false;
  assert.equal(chart.timing.enter, 0);
  Engine.animation = true;
  Engine.reducedMotion = true;
  assert.equal(chart.timing.enter, 0);
  Engine.reducedMotion = false;
  chart.destroy();
});

test("a chart comes to rest", () => {
  const chart = mount(CandleChart, {
    sample: true,
    zoom: true,
    animation: { enter: 40, update: 40, hover: 40 },
  });
  chart.seen = true;
  chart.replay();
  let ts = 1000;
  let steps = 0;
  while (chart.animate((ts += 16)) && steps < 100) steps++;
  assert.ok(steps > 1 && steps < 20, `${steps} steps`);
  chart.zoomTo(2, 8);
  steps = 0;
  while (chart.animate((ts += 16)) && steps < 500) steps++;
  assert.ok(steps > 1 && steps < 60, `${steps} steps`);
  chart.destroy();
});
