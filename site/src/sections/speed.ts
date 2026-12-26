import { AreaChart, buildIndex, LineChart, mergeIndexes, ScatterPlotChart, runDiagnostics, type ChartBase, type ChartDatum } from "@vemox/vanilla-charts";
import reference from "../data/benchmark.json";
import { find, frame, h } from "../lib/dom.js";

export interface Timing {
  first: number;
  redraw: number;
  hover: number;
}

type Host = (host: HTMLElement) => ChartBase;

interface Bench {
  name: string;
  sizes: readonly number[];
  make: Host;
  /** Prepare `size` rows and return the call that hands them to the chart. */
  feed: (chart: ChartBase, size: number) => () => void;
}

const SIZES = [10_000, 100_000, 1_000_000];
const LONG = [1_000_000, 10_000_000, 100_000_000];

const objects =
  (row: (i: number, noise: number) => ChartDatum): Bench["feed"] =>
  (chart, size) => {
    let seed = 7;
    const rows = Array.from({ length: size }, (_, i) => {
      seed = (seed * 16807) % 2147483647;
      return row(i, seed / 2147483647 - 0.5);
    });
    return () => chart.setData(rows);
  };

const arrays: Bench["feed"] = (chart, size) => {
  const y = new Float32Array(size);
  let seed = 7;
  for (let i = 0; i < size; i++) {
    seed = (seed * 16807) % 2147483647;
    y[i] = 50 + ((i % 5654) / 5654) * 20 + (seed / 2147483647) * 12;
  }
  return () => (chart as unknown as LineChart).setArrays({ y });
};

/** More than this would need too much memory on a phone. The rows are indexed in pieces of a million. */
const PIECE = 1 << 20;

const pieces: Bench["feed"] = (chart, size) => {
  const y = new Float32Array(PIECE);
  let seed = 7;
  for (let i = 0; i < PIECE; i++) {
    seed = (seed * 16807) % 2147483647;
    y[i] = 50 + (i / PIECE) * 20 + (seed / 2147483647) * 12;
  }
  const count = Math.ceil(size / PIECE);
  const rows = (piece: number) => y.subarray(0, Math.min(PIECE, size - piece * PIECE));
  return () => {
    const index = mergeIndexes(Array.from({ length: count }, (_, i) => buildIndex(rows(i))));
    const read = (from: number, to: number) => y.slice(from % PIECE, (from % PIECE) + to - from);
    (chart as unknown as LineChart).setArrays({ index, read });
  };
};

const CHARTS: readonly Bench[] = [
  { name: "Line, arrays", sizes: LONG, make: (host) => new LineChart(host) as unknown as ChartBase, feed: (chart, size) => (size > 10_000_000 ? pieces : arrays)(chart, size) },
  { name: "Line", sizes: SIZES, make: (host) => new LineChart(host) as unknown as ChartBase, feed: objects((i, r) => ({ x: i, values: [50 + Math.sin(i / 900) * 20 + r * 12] })) },
  { name: "Area", sizes: SIZES, make: (host) => new AreaChart(host) as unknown as ChartBase, feed: objects((i, r) => ({ x: i, y: 50 + Math.sin(i / 900) * 20 + r * 12 })) },
  { name: "Scatter", sizes: SIZES, make: (host) => new ScatterPlotChart(host) as unknown as ChartBase, feed: objects((i, r) => ({ x: (i * 7919) % 100, y: 50 + Math.sin(i) * 25 + r * 40, group: i % 3 })) },
];

const key = (name: string, size: number) => `${name}-${size}`;
const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];

/**
 * Script time for one chart at 900 × 270. `first` is setData plus the first
 * draw. `redraw` repeats the draw with the same rows. `hover` finds the row
 * under the pointer. Two warm-up passes per chart type are overwritten.
 */
export async function measure(report: (done: string) => void): Promise<Record<string, Timing>> {
  const host = h("div", { "aria-hidden": "true" });
  host.style.cssText = "position:fixed;left:0;top:0;width:900px;opacity:0;pointer-events:none;z-index:-1";
  document.body.append(host);
  const out: Record<string, Timing> = {};
  try {
    for (const { name, sizes, make, feed } of CHARTS) {
      const chart = make(host);
      chart.card.style.width = "900px";
      chart.wrap.style.height = "270px";
      chart.resize();
      for (const size of [10_000, 10_000, ...sizes]) {
        report(`${name}, ${size.toLocaleString("en-US")} rows`);
        await frame();
        await frame();
        const load = feed(chart, size);
        const runs: number[] = [];
        for (let i = 0; i < 3; i++) {
          const start = performance.now();
          load();
          chart.render();
          runs.push(performance.now() - start);
        }
        let start = performance.now();
        for (let i = 0; i < 10; i++) chart.render();
        const redraw = (performance.now() - start) / 10;
        start = performance.now();
        for (let i = 0; i < 100; i++) {
          chart.mx = 60 + i * 8;
          chart.my = 60 + (i % 10) * 15;
          chart.updateHover();
        }
        const hover = (performance.now() - start) / 100;
        out[key(name, size)] = { first: median(runs), redraw, hover };
      }
      chart.destroy();
    }
  } finally {
    host.remove();
  }
  return out;
}

function ms(value: number | undefined): string {
  if (value === undefined) return "–";
  return value < 0.1 ? "< 0.1" : value.toFixed(value < 10 ? 1 : 0);
}

export function mountSpeed(): void {
  const table = find<HTMLTableElement>("[data-bench-table]");
  const button = find<HTMLButtonElement>("[data-bench]");
  const status = find("[data-bench-status]");
  const base = reference.results as Record<string, Timing>;

  function draw(mine: Record<string, Timing> | null): void {
    const cells = (timing: Timing | undefined, edge: boolean) =>
      (["first", "redraw", "hover"] as const).map((field, i) =>
        h("td", { "data-edge": edge && i === 0, "data-empty": !timing }, ms(timing?.[field])),
      );
    table.replaceChildren(
      h("caption", {}, `Milliseconds. Reference: ${reference.machine}, ${reference.date}. “First draw” takes the rows, indexes them, and paints them. “Hover” finds the row under the pointer. The 100,000,000 rows are read and indexed in pieces of a million.`),
      h(
        "thead",
        {},
        h("tr", {}, h("td", {}), h("td", {}), h("th", { colspan: "3", scope: "colgroup", "data-edge": true }, "Reference"), h("th", { colspan: "3", scope: "colgroup", "data-edge": true }, "Your browser")),
        h(
          "tr",
          {},
          h("th", { scope: "col" }, "Chart"),
          h("th", { scope: "col" }, "Rows"),
          ...[0, 1].flatMap(() => ["First draw", "Redraw", "Hover"].map((name, i) => h("th", { scope: "col", "data-edge": i === 0 }, name))),
        ),
      ),
      h(
        "tbody",
        {},
        ...CHARTS.flatMap(({ name, sizes }) =>
          sizes.map((size) =>
            h("tr", {}, h("th", { scope: "row" }, name), h("td", {}, size.toLocaleString("en-US")), ...cells(base[key(name, size)], true), ...cells(mine?.[key(name, size)], true)),
          ),
        ),
      ),
    );
  }

  draw(null);
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const mine = await measure((step) => (status.textContent = `Timing ${step}`));
      draw(mine);
      status.textContent = "Checking every chart type";
      await frame();
      const check = await runDiagnostics();
      status.textContent = check.ok
        ? `Done. All ${check.count} chart types also drew, resized, and cleaned up here.`
        : `Done. ${check.failed.length} chart checks failed here: ${check.failed[0]}`;
    } catch (error) {
      status.textContent = `The run stopped: ${error instanceof Error ? error.message : String(error)}`;
    } finally {
      button.disabled = false;
    }
  });
}
