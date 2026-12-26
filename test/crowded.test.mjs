import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeElement, runFrames } from "./dom.mjs";

const {
  AreaChart,
  DonutChart,
  FunnelChart,
  HorizontalBarChart,
  KpiGridChart,
  LikertChart,
  LineChart,
  ParetoChart,
  ProgressBarListChart,
  SlopeChart,
  SparklineTableChart,
  StatusListChart,
  TableChart,
  TornadoChart,
} = await import("../src/index.ts");

const mount = (Chart, options) => {
  const chart = new Chart(new FakeElement("div"), { animation: false, ...options });
  chart.seen = true;
  chart.ctx.log.length = 0;
  chart.render();
  return chart;
};
const texts = (chart) =>
  chart.ctx.log.filter(([name]) => name === "fillText").map(([, text]) => String(text));
const names = (chart) => texts(chart).filter((text) => text.startsWith("Row"));
const make = (count, row) => Array.from({ length: count }, (_, i) => ({ label: `Row ${i}`, ...row(i) }));

test("a list shows what fits and counts the rest", () => {
  const lists = [
    [DonutChart, (i) => ({ value: i + 1 })],
    [TableChart, (i) => ({ value: i + 1 })],
    [ProgressBarListChart, (i) => ({ value: i % 100 })],
    [KpiGridChart, (i) => ({ value: i, delta: 1 })],
    [StatusListChart, () => ({ status: "ok" })],
    [SparklineTableChart, (i) => ({ values: [i, 2, 3] })],
    [LikertChart, () => ({ values: [1, 2, 3, 2, 1] })],
  ];
  for (const [Chart, row] of lists) {
    const chart = mount(Chart, { data: make(80, row) });
    const shown = names(chart).length;
    const rest = texts(chart).find((text) => /^\+\d+ more$/.test(text));
    assert.ok(shown > 0 && shown < 80, `${Chart.name} shows ${shown}`);
    assert.equal(rest, `+${80 - shown} more`, Chart.name);
    chart.destroy();
    const small = mount(Chart, { data: make(4, row) });
    assert.equal(names(small).length, 4, Chart.name);
    assert.ok(!texts(small).some((text) => text.endsWith("more")), Chart.name);
    small.destroy();
  }
});

test("names beside bars never overlap", () => {
  const charts = [
    [HorizontalBarChart, (i) => ({ value: i + 1 })],
    [FunnelChart, (i) => ({ value: 100 - i })],
    [TornadoChart, (i) => ({ down: i, up: i })],
    [SlopeChart, (i) => ({ values: [i, 90 - i] })],
  ];
  for (const [Chart, row] of charts) {
    const chart = mount(Chart, { data: make(90, row) });
    const columns = new Map();
    for (const [name, text, x, y] of chart.ctx.log)
      if (name === "fillText" && String(text).startsWith("Row"))
        columns.set(Math.round(x), [...(columns.get(Math.round(x)) ?? []), y]);
    assert.ok(columns.size > 0, Chart.name);
    for (const ys of columns.values()) {
      ys.sort((a, b) => a - b);
      ys.slice(1).forEach((y, i) => assert.ok(y - ys[i] >= 11, `${Chart.name}: ${y - ys[i]}`));
    }
    chart.destroy();
  }
});

test("the hovered bar of a tornado is the lit one", () => {
  const chart = mount(TornadoChart, {
    data: [
      { label: "small", down: 1, up: 1 },
      { label: "large", down: 9, up: 9 },
    ],
  });
  chart.hoverIdx = 1;
  chart.settle();
  assert.equal(chart.focus(1), 1);
  chart.ctx.log.length = 0;
  chart.render();
  const alphas = chart.ctx.log.filter(([name, key]) => name === "set" && key === "globalAlpha");
  assert.equal(alphas[0][2], 1);
  chart.destroy();
});

test("a share of nothing is not NaN", () => {
  const funnel = mount(FunnelChart, { data: make(3, (i) => ({ value: i === 1 ? null : 0 })) });
  const pareto = mount(ParetoChart, { data: make(3, () => ({ value: null })) });
  for (const chart of [funnel, pareto]) {
    for (const row of chart.rows())
      for (const { label } of chart.tooltipRows(row)) assert.doesNotMatch(label, /NaN|Infinity/);
    chart.destroy();
  }
});

test("a donut counts only the slices it draws", () => {
  const data = [
    { label: "A", value: 30 },
    { label: "B", value: 10 },
    { label: "C" },
    { label: "D", value: -20 },
  ];
  const chart = mount(DonutChart, { data });
  assert.match(chart.tooltipRows(chart.rows()[0])[0].label, /75%$/);
  assert.ok(texts(chart).includes("40"));
  chart.destroy();
});

test("clear empties every chart, legend included", () => {
  for (const Chart of [FunnelChart, DonutChart, LineChart]) {
    const chart = mount(Chart, { data: make(3, (i) => ({ value: i, values: [i, i] })) });
    chart.clear();
    assert.equal(chart.rowCount, 0, Chart.name);
    chart.destroy();
  }
});

test("made-up rows never join real ones", () => {
  const chart = mount(AreaChart, { sample: true });
  assert.equal(chart.streamable, true);
  chart.setData(make(3, (i) => ({ y: i })));
  assert.equal(chart.streamable, false);
  chart.destroy();
});

test("the value axis glides as long as the caller asks", () => {
  const steps = (durationMs) => {
    const chart = mount(LineChart, { data: make(4, () => ({ y: 10 })) });
    chart.appendData({ label: "peak", y: 1000 }, { transition: { enabled: true, durationMs } });
    chart.flushPending();
    let count = 0;
    let now = performance.now();
    const real = performance.now;
    performance.now = () => now;
    try {
      do {
        chart.render();
        now += 16;
        count++;
      } while (chart.simActive && count < 500);
    } finally {
      performance.now = real;
    }
    chart.destroy();
    return count;
  };
  const [short, long] = [steps(100), steps(800)];
  assert.ok(long > short * 3, `${short} and ${long} frames`);
  runFrames(1);
});
