import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bin2d,
  buildScreenGrid,
  decimateMinMax,
  decimateUnion,
  distToSegment,
  nearestInGrid,
  pointAt,
  retainRows,
  slotAt,
  stepAt,
} from "../src/lod.ts";

describe("decimateMinMax", () => {
  it("keeps every index when the series is already small", () => {
    const idx = decimateMinMax(5, (i) => i, 10);
    assert.deepEqual(idx, [0, 1, 2, 3, 4]);
  });

  it("keeps the first point, the last point, and a spike", () => {
    const n = 101;
    const idx = decimateMinMax(n, (i) => (i === 40 ? 80 : 0), 10);
    assert.equal(idx[0], 0);
    assert.equal(idx[idx.length - 1], n - 1);
    assert.ok(idx.includes(40));
    assert.ok(idx.length <= 10);
    for (let i = 1; i < idx.length; i++) assert.ok(idx[i] > idx[i - 1]);
  });

  it("unions a spike that only one series has", () => {
    const n = 80;
    const idx = decimateUnion(n, 2, (s, i) => (s === 1 && i === 17 ? 40 : 1), 8);
    assert.equal(idx[0], 0);
    assert.equal(idx[idx.length - 1], n - 1);
    assert.ok(idx.includes(17));
  });
});

describe("segment hit testing", () => {
  it("measures point-to-segment distance", () => {
    const on = distToSegment(5, 0, 0, 0, 10, 0);
    assert.equal(on.dist, 0);
    const above = distToSegment(5, 5, 0, 0, 10, 0);
    assert.equal(above.dist, 5);
    const before = distToSegment(-5, 0, 0, 0, 10, 0);
    assert.equal(before.dist, 5);
    assert.equal(before.t, 0);
  });
});

describe("screen grid and 2d bins", () => {
  it("finds the near point and reports how many share its cell", () => {
    const xs = [0, 100, 10];
    const ys = [0, 100, 10];
    const grid = buildScreenGrid(
      3,
      (i) => xs[i],
      (i) => ys[i],
      0,
      0,
      120,
      120,
      8,
    );
    const hit = nearestInGrid(
      grid,
      10,
      10,
      4,
      (i) => xs[i],
      (i) => ys[i],
    );
    assert.equal(hit?.index, 2);
    assert.equal(hit?.aggregateCount, 1);
    const miss = nearestInGrid(
      grid,
      60,
      60,
      4,
      (i) => xs[i],
      (i) => ys[i],
    );
    assert.equal(miss, null);
  });

  it("bins raw observations instead of trusting pre-binned cells", () => {
    const bins = bin2d(
      5,
      () => 1.2,
      () => 1.2,
      4,
      4,
      0,
      4,
      0,
      4,
    );
    const count = bins.counts.reduce((sum, n) => sum + n, 0);
    assert.equal(count, 5);
    assert.ok(bins.first.some((index) => index === 0));
  });
});

describe("retainRows", () => {
  it("appends without a cap and rolls back with one splice", () => {
    const growing = [1];
    assert.equal(retainRows(growing, [2, 3], "append"), 0);
    assert.deepEqual(growing, [1, 2, 3]);
    const windowed = [1, 2, 3];
    const evicted = retainRows(windowed, [4, 5], "rolling", 3);
    assert.equal(evicted, 2);
    assert.deepEqual(windowed, [3, 4, 5]);
    const capped = [1, 2];
    retainRows(capped, [3, 4], "append", 2);
    assert.deepEqual(capped, [3, 4]);
  });
});

describe("100k lod budget", () => {
  it("decimates and grids 100k points within a loose cpu budget", () => {
    const n = 100_000;
    const y = new Float64Array(n);
    for (let i = 0; i < n; i++) y[i] = Math.sin(i / 50) + (i === 12345 ? 50 : 0);
    const t0 = performance.now();
    const idx = decimateMinMax(n, (i) => y[i], 1600);
    const decimateMs = performance.now() - t0;
    assert.ok(idx.includes(0));
    assert.ok(idx.includes(n - 1));
    assert.ok(idx.includes(12345));
    assert.ok(idx.length <= 1600);
    assert.ok(decimateMs < 250, `decimate ${decimateMs.toFixed(1)}ms`);

    const t1 = performance.now();
    const grid = buildScreenGrid(
      n,
      (i) => i % 800,
      (i) => (i * 17) % 400,
      0,
      0,
      800,
      400,
      4,
    );
    const gridMs = performance.now() - t1;
    assert.equal(grid.placed, n);
    assert.ok(gridMs < 400, `grid ${gridMs.toFixed(1)}ms`);

    const t2 = performance.now();
    for (let q = 0; q < 200; q++) {
      nearestInGrid(
        grid,
        40 + (q % 50),
        20,
        8,
        (i) => i % 800,
        (i) => (i * 17) % 400,
      );
    }
    const queryMs = performance.now() - t2;
    assert.ok(queryMs < 80, `query ${queryMs.toFixed(1)}ms`);
    console.log(
      JSON.stringify({
        points: n,
        decimateMs: Number(decimateMs.toFixed(2)),
        gridMs: Number(gridMs.toFixed(2)),
        query200Ms: Number(queryMs.toFixed(2)),
        decimatedVertices: idx.length,
      }),
    );
  });
});

describe("marks along x", () => {
  it("gives every place inside the plot to a slot", () => {
    const seen = new Set<number>();
    for (let x = 40; x < 440; x += 0.5) seen.add(slotAt(x, 40, 400, 7));
    assert.deepEqual([...seen], [0, 1, 2, 3, 4, 5, 6]);
    assert.equal(slotAt(39, 40, 400, 7), -1);
    assert.equal(slotAt(440, 40, 400, 7), -1);
    assert.equal(slotAt(10, 0, 0, 7), -1);
  });

  it("finds the nearest point, also a little beside the plot", () => {
    assert.equal(pointAt(32, 40, 400, 5), 0);
    assert.equal(pointAt(189, 40, 400, 5), 1);
    assert.equal(pointAt(191, 40, 400, 5), 2);
    assert.equal(pointAt(449, 40, 400, 5), 4);
    assert.equal(pointAt(470, 40, 400, 5), -1);
  });

  it("holds a step until the next one starts", () => {
    assert.equal(stepAt(130, 40, 400, 5), 0);
    assert.equal(stepAt(141, 40, 400, 5), 1);
  });
});
