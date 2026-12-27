import { AreaChart, buildIndex, LineChart, mergeIndexes, ScatterPlotChart, type ChartBase, type ChartDatum } from "@vemox/vanilla-charts";

export interface Timing {
  first: number;
  redraw: number;
  hover: number;
}

interface Series {
  name: string;
  sizes: readonly number[];
  make: (host: HTMLElement) => ChartBase;
  feed: (chart: ChartBase, size: number) => () => void;
}

const ROW_SIZES = [10_000, 100_000, 1_000_000];
const ARRAY_SIZES = [1_000_000, 10_000_000, 100_000_000];
const LARGEST_ARRAY = 10_000_000;
const PIECE = 1 << 20;

function noise(): () => number {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const feedRows =
  (row: (i: number, noise: number) => ChartDatum): Series["feed"] =>
  (chart, size) => {
    const random = noise();
    const rows = Array.from({ length: size }, (_, i) => row(i, random() - 0.5));
    return () => chart.setData(rows);
  };

function arrayOf(size: number, cycle: number): Float32Array {
  const random = noise();
  return Float32Array.from({ length: size }, (_, i) => 50 + ((i % cycle) / cycle) * 20 + random() * 12);
}

const feedArray: Series["feed"] = (chart, size) => {
  const y = arrayOf(size, 5654);
  return () => (chart as unknown as LineChart).setArrays({ y });
};

const feedPieces: Series["feed"] = (chart, size) => {
  const y = arrayOf(PIECE, PIECE);
  const count = Math.ceil(size / PIECE);
  const piece = (i: number) => y.subarray(0, Math.min(PIECE, size - i * PIECE));
  return () => {
    const index = mergeIndexes(Array.from({ length: count }, (_, i) => buildIndex(piece(i))));
    const read = (from: number, to: number) => y.slice(from % PIECE, (from % PIECE) + to - from);
    (chart as unknown as LineChart).setArrays({ index, read });
  };
};

const base = (chart: unknown) => chart as ChartBase;

export const SERIES: readonly Series[] = [
  {
    name: "Line, arrays",
    sizes: ARRAY_SIZES,
    make: (host) => base(new LineChart(host)),
    feed: (chart, size) => (size > LARGEST_ARRAY ? feedPieces : feedArray)(chart, size),
  },
  {
    name: "Line",
    sizes: ROW_SIZES,
    make: (host) => base(new LineChart(host)),
    feed: feedRows((i, r) => ({ x: i, values: [50 + Math.sin(i / 900) * 20 + r * 12] })),
  },
  {
    name: "Area",
    sizes: ROW_SIZES,
    make: (host) => base(new AreaChart(host)),
    feed: feedRows((i, r) => ({ x: i, y: 50 + Math.sin(i / 900) * 20 + r * 12 })),
  },
  {
    name: "Scatter",
    sizes: ROW_SIZES,
    make: (host) => base(new ScatterPlotChart(host)),
    feed: feedRows((i, r) => ({ x: (i * 7919) % 100, y: 50 + Math.sin(i) * 25 + r * 40, group: i % 3 })),
  },
];

export const keyOf = (name: string, size: number) => `${name}-${size}`;

const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

function average(times: number, run: (i: number) => void): number {
  const start = performance.now();
  for (let i = 0; i < times; i++) run(i);
  return (performance.now() - start) / times;
}

function timeOne(chart: ChartBase, load: () => void): Timing {
  const draws = [0, 1, 2].map(() =>
    average(1, () => {
      load();
      chart.render();
    }),
  );
  return {
    first: draws.sort((a, b) => a - b)[1],
    redraw: average(10, () => chart.render()),
    hover: average(100, (i) => {
      chart.mx = 60 + i * 8;
      chart.my = 60 + (i % 10) * 15;
      chart.updateHover();
    }),
  };
}

export async function measure(report: (step: string) => void, stopped: () => boolean): Promise<Record<string, Timing> | null> {
  const host = document.createElement("div");
  host.className = "bench-host";
  host.setAttribute("aria-hidden", "true");
  document.body.append(host);
  const timings: Record<string, Timing> = {};
  try {
    for (const { name, sizes, make, feed } of SERIES) {
      const chart = make(host);
      chart.card.style.width = "900px";
      chart.wrap.style.height = "270px";
      chart.resize();
      const warmUp = [10_000, 10_000];
      for (const size of [...warmUp, ...sizes]) {
        report(`${name}, ${size.toLocaleString("en-US")} rows`);
        await nextFrame();
        await nextFrame();
        if (stopped()) {
          chart.destroy();
          return null;
        }
        timings[keyOf(name, size)] = timeOne(chart, feed(chart, size));
      }
      chart.destroy();
    }
  } finally {
    host.remove();
  }
  return timings;
}
