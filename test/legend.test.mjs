import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { FakeElement, runFrames, size } from "./dom.mjs";

const {
  AreaChart,
  buildIndex,
  CandleChart,
  CHART_REGISTRY,
  ChartBase,
  DonutChart,
  GroupedBarChart,
  LineChart,
  NodeGraphChart,
  RadarChart,
  ScatterPlotChart,
  StackedAreaChart,
  StackedBarChart,
  strokeLine,
} = await import("../src/index.ts");

const NAMES = ["Online", "Store", "Phone"];
const rowsOf = (n, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ label: `D${from + i}`, values: [10 + i, 200 - i, 30 + i] }));

const open = [];
function mount(Chart, options = {}) {
  const chart = new Chart(new FakeElement("div"), { animation: false, ...options });
  chart.seen = true;
  chart.render();
  open.push(chart);
  return chart;
}
afterEach(() => {
  for (const chart of open.splice(0)) chart.destroy();
  Object.assign(size, { w: 600, h: 270 });
});

const line = (options) => mount(LineChart, { data: rowsOf(8), series: NAMES, ...options });
const entries = (chart) => [
  ...chart.legend.children,
  ...(chart.card.children[1].children[2]?.children ?? []),
];
const click = (chart, index) => {
  chart.card.fire("click", { target: entries(chart)[index].children[1] });
  chart.render();
};
const states = (chart) => entries(chart).map((entry) => entry.dataset.state || "normal");

function paints(chart) {
  chart.ctx.log.length = 0;
  chart.render();
  return chart.ctx.log
    .filter(([name, key]) => name === "set" && /Style$/.test(key))
    .map(([, , value]) => value);
}
const own = (chart, s) => chart.seriesAt(s).a;

describe("a click in the legend", () => {
  test("all series start at full strength", () => {
    const chart = line();
    assert.equal(chart.selected, null);
    assert.deepEqual(states(chart), ["normal", "normal", "normal"]);
    const used = paints(chart);
    for (const s of [0, 1, 2]) assert.ok(used.includes(own(chart, s)));
  });

  test("selects its series and fades the others", () => {
    const chart = line();
    click(chart, 1);
    assert.deepEqual(chart.selected, { label: "Store", index: 1 });
    assert.deepEqual(states(chart), ["faded", "selected", "faded"]);
    const used = paints(chart);
    assert.ok(used.includes(own(chart, 1)), "its own color");
    assert.ok(!used.includes(own(chart, 0)) && !used.includes(own(chart, 2)));
    assert.ok(used.includes(chart.pale(own(chart, 0), 0)), "still there, fainter");
    assert.equal(chart.strength(0), 0.18);
  });

  test("a second click shows all again, another one moves the selection", () => {
    const chart = line();
    click(chart, 1);
    click(chart, 2);
    assert.equal(chart.selected.label, "Phone");
    assert.deepEqual(states(chart), ["faded", "faded", "selected"]);
    click(chart, 2);
    assert.equal(chart.selected, null);
    assert.deepEqual(states(chart), ["normal", "normal", "normal"]);
    assert.ok(paints(chart).includes(own(chart, 0)));
  });

  test("the selected series is drawn last", () => {
    const chart = line();
    click(chart, 0);
    const used = paints(chart);
    assert.ok(used.indexOf(own(chart, 0)) > used.indexOf(chart.pale(own(chart, 2), 2)));
  });

  test("onSelect hears clicks, not calls", () => {
    const heard = [];
    const chart = line({ onSelect: (one) => heard.push(one?.label ?? null) });
    click(chart, 1);
    click(chart, 1);
    chart.select("Phone");
    chart.select(null);
    assert.deepEqual(heard, ["Store", null]);
  });

  test("toggleOff: false keeps the selection", () => {
    const chart = line({ seriesInteraction: { toggleOff: false } });
    click(chart, 1);
    click(chart, 1);
    assert.equal(chart.selected.label, "Store");
    chart.select(null);
    assert.equal(chart.selected, null);
  });

  test("dimOpacity comes from the option, then from CSS", () => {
    assert.equal(line({ seriesInteraction: { dimOpacity: 0.5 } }).strength(0), 1);
    const chart = line({ seriesInteraction: { dimOpacity: 0.5 } });
    chart.card.style.setProperty("--charts-dim-opacity", "0.3");
    chart.restyle();
    click(chart, 1);
    assert.equal(chart.strength(0), 0.5);
    chart.setSeriesInteraction(true);
    chart.render();
    assert.equal(chart.strength(0), 0.3);
  });

  test("fades instead of jumping when motion is on", () => {
    const chart = line({ animation: { enter: false } });
    chart.settle();
    chart.card.fire("click", { target: entries(chart)[1] });
    assert.equal(chart.strength(0), 1);
    assert.equal(chart.animate(1000), true);
    const first = chart.strength(0);
    assert.ok(first < 1 && first > 0.18);
    for (let t = 1016; chart.animate(t) && t < 3000; t += 16);
    assert.equal(chart.strength(0), 0.18);
    assert.equal(chart.strength(1), 1);
  });
});

describe("isolate", () => {
  const seriesInteraction = { mode: "isolate" };

  test("leaves the others out and keeps their entries", () => {
    const chart = line({ seriesInteraction });
    click(chart, 0);
    assert.deepEqual(states(chart), ["selected", "hidden", "hidden"]);
    const used = paints(chart);
    assert.ok(used.includes(own(chart, 0)));
    assert.ok(!used.includes(own(chart, 1)) && !used.includes(own(chart, 2)));
    click(chart, 2);
    assert.equal(chart.selected.label, "Phone");
    click(chart, 2);
    assert.deepEqual(states(chart), ["normal", "normal", "normal"]);
  });

  test("fits the axis and the stack to what is left", () => {
    for (const Chart of [LineChart, GroupedBarChart, StackedBarChart, StackedAreaChart]) {
      const chart = mount(Chart, { data: rowsOf(6), series: NAMES, seriesInteraction });
      const top = () => {
        chart.ctx.log.length = 0;
        chart.render();
        const labels = chart.ctx.log.filter(([name]) => name === "fillText").map(([, text]) => Number(text));
        return Math.max(...labels.filter(Number.isFinite));
      };
      assert.ok(top() >= 200, Chart.name);
      chart.select("Online");
      assert.ok(top() <= 20, Chart.name);
      chart.select(null);
      assert.ok(top() >= 200, Chart.name);
    }
  });

  test("the tooltip leaves out hidden series", () => {
    const chart = mount(StackedBarChart, { data: rowsOf(3), series: NAMES, seriesInteraction });
    assert.equal(chart.tooltipRows(chart.rows()[0]).length, 3);
    chart.select("Store");
    assert.deepEqual(
      chart.tooltipRows(chart.rows()[0]).map((row) => row.label),
      ["Store: 200"],
    );
  });

  test("pointer and arrow keys pass over hidden marks", () => {
    const data = [
      { o: 1, h: 3, l: 0, c: 2 },
      { o: 2, h: 3, l: 0, c: 1 },
      { o: 1, h: 3, l: 0, c: 2 },
    ];
    const chart = mount(CandleChart, { data, seriesInteraction });
    chart.select("Up");
    const key = (name) => chart.canvas.fire("keydown", { key: name });
    key("ArrowRight");
    assert.equal(chart.hoverIdx, 0);
    key("ArrowRight");
    assert.equal(chart.hoverIdx, 2);
    chart.canvas.fire("pointermove", { clientX: 44 + 270, clientY: 100 });
    assert.equal(chart.hoverIdx, -1);
    chart.canvas.fire("pointermove", { clientX: 44 + 90, clientY: 100 });
    assert.equal(chart.hoverIdx, 0);
  });

  test("a mode set later takes over the selection", () => {
    const chart = line();
    chart.select("Store");
    chart.setSeriesInteraction(seriesInteraction);
    chart.render();
    assert.deepEqual(states(chart), ["hidden", "selected", "hidden"]);
    assert.equal(chart.strength(0), 0);
  });
});

describe("the selection stays", () => {
  test("through update, setData, appendData, resize, setTheme, restyle, and frames", () => {
    const chart = line();
    const data = chart.data;
    click(chart, 1);
    const holds = (step) => {
      runFrames(3);
      chart.render();
      assert.deepEqual(chart.selected, { label: "Store", index: 1 }, step);
      assert.deepEqual(states(chart), ["faded", "selected", "faded"], step);
      assert.equal(chart.strength(2), 0.18, step);
    };
    chart.update();
    holds("update");
    chart.setData(rowsOf(20));
    holds("setData");
    for (let i = 0; i < 50; i++) {
      chart.appendData(rowsOf(1, i), { mode: "rolling", maxPoints: 12 });
      chart.flushPending();
    }
    holds("appendData");
    Object.assign(size, { w: 320, h: 180 });
    chart.resize();
    holds("resize");
    chart.setTheme("light");
    holds("setTheme");
    chart.card.style.setProperty("--charts-series-2", "#ff0000");
    chart.restyle();
    holds("CSS");
    assert.ok(paints(chart).includes("#ff0000"), "the new color at full strength");
    assert.equal(data.length, 8);
  });

  test("with its row when the order changes, and with the right one of two equal names", () => {
    const row = (label, value) => ({ label, value });
    const chart = mount(DonutChart, { data: [row("A", 1), row("B", 2), row("B", 3), row("C", 4)] });
    chart.select(2);
    chart.setData([row("C", 4), row("B", 2), row("A", 1), row("B", 3)]);
    assert.deepEqual(chart.selected, { label: "B", index: 3 });
    chart.select("C");
    chart.setData([row("A", 1), row("C", 4)]);
    assert.deepEqual(chart.selected, { label: "C", index: 1 });
  });

  test("until its series is gone", () => {
    const heard = [];
    const data = ["A", "B", "C"].map((label, i) => ({ label, value: i + 1 }));
    const chart = mount(DonutChart, { data, onSelect: (one) => heard.push(one) });
    chart.select("C");
    chart.setData(data.slice(0, 2));
    assert.equal(chart.selected, null);
    assert.deepEqual(heard, [null]);
    assert.equal(chart.strength(0), 1, "nothing stays faint");
    chart.setData(data);
    assert.equal(chart.selected, null, "it does not come back by itself");
  });

  test("while a chart is empty between two sets of rows", () => {
    const data = ["A", "B"].map((label, i) => ({ label, value: i + 1 }));
    const chart = mount(DonutChart, { data });
    chart.select("B");
    chart.setData([]);
    chart.render();
    assert.equal(chart.selected, null);
    chart.setData(data);
    assert.equal(chart.selected.label, "B");
  });

  test("when arrays are replaced", () => {
    const y = () => [1, 2, 3].map((s) => Float32Array.from({ length: 5000 }, (_, i) => s * 10 + (i % 7)));
    const chart = mount(LineChart, { series: NAMES, arrays: { y: y() } });
    chart.select("Phone");
    chart.setArrays({ y: y(), index: y().map((values) => buildIndex(values)) });
    assert.deepEqual(chart.selected, { label: "Phone", index: 2 });
  });

  test("and never touches the rows of the caller", () => {
    const data = Object.freeze(
      rowsOf(5).map((row) => Object.freeze({ ...row, values: Object.freeze(row.values) })),
    );
    const before = JSON.stringify(data);
    for (const mode of ["highlight", "isolate"]) {
      const chart = mount(StackedAreaChart, { data, series: NAMES, seriesInteraction: { mode } });
      click(chart, 1);
      click(chart, 0);
    }
    assert.equal(JSON.stringify(data), before);
  });
});

describe("charts side by side", () => {
  test("have selections of their own, even with the same rows", () => {
    const data = rowsOf(6);
    const [a, b] = [line({ data }), line({ data })];
    click(a, 0);
    assert.equal(b.selected, null);
    click(b, 2);
    assert.equal(a.selected.label, "Online");
    assert.deepEqual(states(b), ["faded", "faded", "selected"]);
  });

  test("destroy removes the listener and the buttons", () => {
    const chart = line();
    const { card } = chart;
    assert.equal(card.listeners.click.length, 1);
    chart.destroy();
    assert.equal(card.listeners.click.length, 0);
    chart.select("Store");
    assert.equal(card.parent, null);
  });

  test("one listener serves every entry, and entries are kept", () => {
    const chart = line();
    const before = entries(chart);
    for (let i = 0; i < 20; i++) {
      chart.setData(rowsOf(4 + i));
      click(chart, i % 3);
    }
    assert.deepEqual(entries(chart), before);
    assert.equal(chart.card.listeners.click.length, 1);
    assert.ok(before.every((entry) => !entry.listeners.click));
  });
});

describe("the entries", () => {
  test("are buttons with a pressed state, a name, and an announcement", () => {
    const chart = line({ title: "Sales" });
    assert.equal(chart.legend.attributes.role, "group");
    assert.equal(chart.legend.attributes["aria-label"], "Legend of Sales");
    const [first, second] = entries(chart);
    assert.equal(first.tagName, "BUTTON");
    assert.equal(first.attributes.type, "button");
    assert.ok(!("tabindex" in first.attributes));
    assert.equal(first.attributes["aria-pressed"], "false");
    click(chart, 1);
    assert.equal(second.attributes["aria-pressed"], "true");
    assert.match(first.textContent, /Online , faded/);
    assert.doesNotMatch(second.textContent, /faded|hidden/);
    const live = chart.wrap.children[1];
    assert.equal(live.textContent, "Store selected, others faded");
    click(chart, 1);
    assert.equal(live.textContent, "All shown");
  });

  test("lie over the list that a round chart draws", () => {
    const data = ["A", "B", "C"].map((label, i) => ({ label, value: i + 1 }));
    const chart = mount(DonutChart, { data });
    const [a, b] = entries(chart);
    assert.equal(entries(chart).length, 3);
    assert.equal(b.children[1].textContent, "B 2");
    assert.ok(Number.parseFloat(b.style.top) - Number.parseFloat(a.style.top) >= 15);
    click(chart, 1);
    assert.deepEqual(states(chart), ["faded", "selected", "faded"]);
    chart.clear();
    chart.render();
    assert.equal(chart.wrap.children.length, 2, "no buttons without rows");
  });

  test("are plain text when switched off", () => {
    for (const off of [false, { enabled: false }]) {
      const chart = line({ seriesInteraction: off });
      assert.equal(entries(chart)[0].tagName, "DIV");
      click(chart, 1);
      assert.equal(chart.selected, null);
      const donut = mount(DonutChart, {
        data: rowsOf(3).map((row, i) => ({ ...row, value: i + 1 })),
        seriesInteraction: off,
      });
      assert.equal(entries(donut).length, 0);
    }
    const chart = line();
    click(chart, 1);
    chart.setSeriesInteraction(false);
    chart.render();
    assert.equal(chart.selected, null);
    assert.equal(entries(chart)[0].tagName, "DIV");
    chart.setSeriesInteraction(true);
    assert.equal(entries(chart)[0].tagName, "BUTTON");
  });

  test("one series has nothing to select", () => {
    const chart = mount(LineChart, { data: [{ y: 1 }, { y: 2 }], series: ["Only"] });
    assert.equal(entries(chart)[0].tagName, "DIV");
    assert.equal(entries(mount(AreaChart, { data: [{ y: 1 }, { y: 2 }] })).length, 0);
  });
});

describe("other parts of a chart", () => {
  test("a click on the plot selects nothing, and hover still works", () => {
    const chart = line();
    chart.card.fire("click", { target: chart.canvas });
    assert.equal(chart.selected, null);
    chart.canvas.fire("pointermove", { clientX: 300, clientY: 100 });
    const at = chart.hoverIdx;
    assert.ok(at >= 0);
    click(chart, 1);
    chart.canvas.fire("pointermove", { clientX: 300, clientY: 100 });
    assert.equal(chart.hoverIdx, at);
    assert.equal(chart.selected.label, "Store");
  });

  test("a zoomed chart keeps view and selection", () => {
    const chart = line({ data: rowsOf(200), zoom: true });
    chart.zoomTo(50, 90);
    chart.settle();
    click(chart, 1);
    assert.deepEqual(chart.view, { from: 50, to: 90 });
    chart.resetZoom();
    assert.equal(chart.selected.label, "Store");
  });

  test("a dense scatter plot shows the selected group in every cell that has it", () => {
    const data = Array.from({ length: 3000 }, (_, i) => ({
      x: i % 50,
      y: i % 40,
      group: `G${(i % 50) % 3}`,
    }));
    const chart = mount(ScatterPlotChart, { data });
    const dots = () => {
      chart.ctx.log.length = 0;
      chart.render();
      return chart.ctx.log.filter(([name]) => name === "arc").length;
    };
    const all = dots();
    chart.select("G2");
    assert.equal(dots(), all);
    chart.setSeriesInteraction({ mode: "isolate" });
    const alone = dots();
    assert.ok(alone > 0 && alone < all);
  });

  test("links of a node graph fade with their ends", () => {
    const data = [
      { id: "a", group: "One" },
      { id: "b", group: "Two" },
      { source: "a", target: "b" },
    ];
    const chart = mount(NodeGraphChart, { data, seriesInteraction: { mode: "isolate" } });
    chart.simActive = false;
    const lines = () => {
      chart.ctx.log.length = 0;
      chart.render();
      return chart.ctx.log.filter(([name]) => name === "lineTo").length;
    };
    assert.equal(lines(), 1);
    chart.select("One");
    assert.equal(lines(), 0);
  });

  test("a chart of your own can join in", () => {
    class Tracks extends ChartBase {
      picks = "series";
      constructor(element, options) {
        super(element, "Tracks", "tracks", options);
        this.nameSeries("values");
        this.start();
      }
      render() {
        const rows = this.rows();
        this.inOrder(this.series.length, (s) => {
          const points = rows.map((row, i) => ({ x: i * 10, y: row.values[s] }));
          strokeLine(this.ctx, points, this.pale(this.seriesAt(s).a, s), 1);
        });
      }
    }
    const chart = mount(Tracks, { data: rowsOf(4), seriesInteraction: { mode: "isolate" } });
    click(chart, 2);
    const used = paints(chart);
    assert.ok(used.includes(own(chart, 2)) && !used.includes(own(chart, 0)));
  });
});

describe("every chart of the registry", () => {
  const PLAIN = 82;
  const SMALL = new Set(["comparisonbars", "sparkcombo"]);
  const picture = (chart) => {
    chart.ctx.log.length = 0;
    chart.render();
    return JSON.stringify(chart.ctx.log);
  };

  test("with a legend of two names or more reacts to it, in both modes, and comes back", () => {
    let plain = 0;
    for (const entry of CHART_REGISTRY) {
      const chart = mount(entry.Ctor, { sample: true });
      for (let i = 0; i < 400 && chart.simActive; i++) chart.tick(0);
      const names = chart.pickNames();
      const list = entries(chart);
      if (names.length < 2) {
        plain++;
        assert.ok(
          list.every((node) => node.tagName !== "BUTTON"),
          entry.key,
        );
        assert.ok(chart.legend.children.length < 2, `${entry.key} names several things but ignores clicks`);
        continue;
      }
      assert.equal(list.length, names.length, entry.key);
      assert.ok(
        list.every((node) => node.tagName === "BUTTON"),
        entry.key,
      );
      const rows = JSON.stringify(chart.data);
      const before = picture(chart);
      for (const mode of ["highlight", "isolate"]) {
        chart.setSeriesInteraction({ mode });
        const seen = new Set([before]);
        names.forEach((name, i) => {
          click(chart, i);
          assert.deepEqual(chart.selected, { label: name, index: i }, entry.key);
          seen.add(picture(chart));
        });
        assert.ok(seen.size > names.length - 1, `${entry.key} draws the same in ${mode} mode`);
        click(chart, names.length - 1);
        assert.equal(chart.selected, null);
        assert.equal(picture(chart), before, `${entry.key} does not come back from ${mode} mode`);
      }
      assert.equal(JSON.stringify(chart.data), rows, `${entry.key} changed its rows`);
      chart.destroy();
    }
    assert.equal(plain, PLAIN, `${CHART_REGISTRY.length - PLAIN} charts have a clickable legend`);
  });

  test("shows a small chart's selection from code", () => {
    for (const entry of CHART_REGISTRY.filter(({ key }) => SMALL.has(key))) {
      const chart = mount(entry.Ctor, { sample: true });
      const before = picture(chart);
      chart.select(1);
      assert.notEqual(picture(chart), before, entry.key);
    }
  });
});

test("a hundred thousand rows and steady appends keep the selection cheap", () => {
  const chart = line({ data: rowsOf(100_000) });
  click(chart, 1);
  let asked = 0;
  const pickNames = chart.pickNames.bind(chart);
  chart.pickNames = () => {
    asked++;
    return pickNames();
  };
  for (let i = 0; i < 100; i++) chart.render();
  assert.equal(asked, 0, "a draw does not look the selection up");
  for (let i = 0; i < 30; i++) {
    chart.appendData(rowsOf(10));
    chart.flushPending();
    chart.render();
  }
  assert.equal(asked, 30);
  assert.equal(chart.selected.label, "Store");
});

test("a radar chart keeps the selected row in front", () => {
  const data = ["A", "B"].map((label, i) => ({ label, values: [1 + i, 2, 3] }));
  const chart = mount(RadarChart, { data });
  chart.select("A");
  const used = paints(chart);
  assert.ok(used.lastIndexOf(own(chart, 0)) > used.lastIndexOf(own(chart, 1)));
});
