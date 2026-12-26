import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { overlayTheme } from "../src/css-theme.ts";
import { decimateLttb, decimateMinMax } from "../src/lod.ts";
import { searchCharts } from "../src/search.ts";
import { heikinAshi, numericColumns, pearson, renkoBricks } from "../src/series.ts";
import { DARK_THEME } from "../src/theme.ts";
import type { RegistryEntry } from "../src/types.ts";

describe("css theme overlay", () => {
  it("keeps the theme when variables are empty", () => {
    const resolved = overlayTheme(DARK_THEME, {});
    assert.equal(resolved.theme.bg, DARK_THEME.bg);
    assert.equal(resolved.theme.accent, DARK_THEME.accent);
    assert.equal(resolved.series.length, 0);
    assert.equal(resolved.lineWidth, 1);
  });

  it("overrides canvas colors and the first series stop", () => {
    const resolved = overlayTheme(DARK_THEME, {
      "--charts-background": "#112233",
      "--charts-primary": "#416ed8",
      "--charts-line-width": "3.5px",
      "--charts-series-1": "#e11d48",
      "--charts-series-1-end": "#fb7185",
      "--charts-font-family": "Inter, sans-serif",
    });
    assert.equal(resolved.theme.bg, "#112233");
    assert.equal(resolved.theme.accent, "#416ed8");
    assert.equal(resolved.lineWidth, 3.5);
    assert.deepEqual(resolved.series[0], { a: "#e11d48", b: "#fb7185" });
    assert.equal(resolved.theme.fontFamily, "Inter, sans-serif");
  });

  it("rejects a style injection in a font family", () => {
    const resolved = overlayTheme(DARK_THEME, { "--charts-font-family": "Inter; color: red" });
    assert.equal(resolved.theme.fontFamily, DARK_THEME.fontFamily);
  });

  it("uses text color and secondary only as fallbacks", () => {
    const resolved = overlayTheme(DARK_THEME, {
      "--charts-text-color": "#102030",
      "--charts-secondary": "#168f83",
    });
    assert.equal(resolved.theme.fg, "#102030");
    assert.deepEqual(resolved.series[1], { a: "#168f83", b: "#168f83" });
  });
});

const sample = [
  {
    key: "line",
    title: "Multi-Series Line",
    className: "LineChart",
    category: "Time series",
    Ctor: class {},
  },
  {
    key: "renko",
    title: "Renko",
    className: "RenkoChart",
    category: "Time series",
    Ctor: class {},
    tags: ["financial"],
    summary: "Fixed-size price bricks.",
  },
  { key: "pie", title: "Pie Chart", className: "PieChart", category: "Composition", Ctor: class {} },
] as unknown as RegistryEntry[];

describe("chart search", () => {
  it("matches category words and a new chart's own tags", () => {
    const financial = searchCharts(sample, "financial");
    assert.deepEqual(
      financial.map((entry) => entry.key),
      ["renko"],
    );
    const large = searchCharts(sample, "large datasets");
    assert.deepEqual(
      large.map((entry) => entry.key),
      ["line"],
    );
    const hierarchical = searchCharts(sample, "hierarchical");
    assert.deepEqual(
      hierarchical.map((entry) => entry.key),
      ["pie"],
    );
  });
});

describe("series transforms", () => {
  it("builds heikin-ashi from OHLC and smooths the open", () => {
    const bars = heikinAshi([
      { o: 10, h: 14, l: 9, c: 12 },
      { o: 12, h: 16, l: 11, c: 15 },
    ]);
    assert.equal(bars.length, 2);
    assert.equal(bars[0].c, (10 + 14 + 9 + 12) / 4);
    assert.equal(bars[0].o, (10 + 12) / 2);
    assert.equal(bars[1].o, (bars[0].o + bars[0].c) / 2);
    assert.ok(bars[0].h >= bars[0].c && bars[0].l <= bars[0].c);
  });

  it("prints renko bricks only when price moves a full brick", () => {
    const bricks = renkoBricks([10, 10.4, 12.2, 14.1, 11.9], 2);
    assert.equal(bricks.length, 3);
    assert.equal(bricks[0].dir, 1);
    assert.equal(bricks[0].low, 10);
    assert.equal(bricks[1].high, 14);
    assert.equal(bricks[2].dir, -1);
    assert.equal(bricks[2].low, 12);
    assert.equal(renkoBricks([10, 11], 2).length, 0);
  });

  it("prints every brick of a price that has no exact binary form", () => {
    const bricks = renkoBricks([0, 0.3, 0], 0.1);
    assert.deepEqual(
      bricks.map(({ dir, low, high }) => [dir, low, high]),
      [
        [1, 0, 0.1],
        [1, 0.1, 0.2],
        [1, 0.2, 0.3],
        [-1, 0.2, 0.3],
        [-1, 0.1, 0.2],
        [-1, 0, 0.1],
      ],
    );
  });

  it("refuses a brick that would print without end", () => {
    assert.throws(() => renkoBricks([1, 1e9], 1e-6), RangeError);
    assert.throws(() => renkoBricks([1e17, 2e17], 1), RangeError);
  });

  it("correlates identical columns and ignores labels", () => {
    assert.ok(Math.abs(pearson([1, 2, 3, 4], [2, 4, 6, 8]) - 1) < 1e-9);
    const { keys, cols } = numericColumns([
      { name: "a", x: 1, y: 2 },
      { name: "b", x: 2, y: 4 },
      { name: "c", x: 3, y: 6 },
    ]);
    assert.deepEqual(keys, ["x", "y"]);
    assert.equal(cols[0].length, 3);
  });
});

describe("million-point decimation", () => {
  it("keeps a spike in a million-point min/max envelope", () => {
    const n = 1_000_000;
    const spike = 654321;
    const y = (i: number) => (i === spike ? 1_000_000 : Math.sin(i / 80));
    const t0 = performance.now();
    const idx = decimateMinMax(n, y, 1600);
    const ms = performance.now() - t0;
    assert.equal(idx[0], 0);
    assert.equal(idx[idx.length - 1], n - 1);
    assert.ok(idx.includes(spike));
    assert.ok(idx.length <= 1600);
    assert.ok(ms < 1500, `min/max took ${ms.toFixed(1)} ms`);
    const t1 = performance.now();
    const lttb = decimateLttb(n, (i: number) => Math.sin(i / 80), 800);
    const lttbMs = performance.now() - t1;
    assert.equal(lttb[0], 0);
    assert.equal(lttb[lttb.length - 1], n - 1);
    assert.ok(lttb.length <= 800);
    assert.ok(lttbMs < 2500, `lttb took ${lttbMs.toFixed(1)} ms`);
    console.log(
      JSON.stringify({
        points: n,
        minMaxMs: Number(ms.toFixed(2)),
        minMaxVertices: idx.length,
        lttbMs: Number(lttbMs.toFixed(2)),
        lttbVertices: lttb.length,
      }),
    );
  });
});
