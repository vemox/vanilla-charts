import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { finiteRange, kagiLines, niceStep, pointAndFigure, volumeProfile } from "../src/series.ts";

const walk = (n: number) =>
  Array.from(
    { length: n },
    (_, i) => 100 + Math.sin(i / 7) * 9 + Math.sin(i / 2.7) * 4 + Math.cos(i / 31) * 12,
  );

describe("kagi", () => {
  it("turns only after a full reversal", () => {
    const lines = kagiLines([10, 14, 12.5, 16, 12, 13, 11], 3);
    assert.deepEqual(
      lines.map((l) => [l.dir, l.from, l.to]),
      [
        [1, 10, 16],
        [-1, 16, 11],
      ],
    );
    assert.deepEqual([lines[1].start, lines[1].end], [3, 6]);
  });

  it("thickens past the shoulder and thins past the waist, inside one line", () => {
    const lines = kagiLines([10, 20, 15, 25, 12, 30], 4);
    assert.deepEqual(lines[0].pieces, [{ from: 10, to: 20, yang: true }]);
    // 25 to 12 breaks the waist at 15.
    assert.deepEqual(lines[3].pieces, [
      { from: 25, to: 15, yang: true },
      { from: 15, to: 12, yang: false },
    ]);
    // 12 to 30 passes the shoulder at 25.
    assert.deepEqual(lines[4].pieces, [
      { from: 12, to: 25, yang: false },
      { from: 25, to: 30, yang: true },
    ]);
  });

  it("is continuous and alternates on a long walk", () => {
    const lines = kagiLines(walk(5000), 2);
    assert.ok(lines.length > 100);
    for (let i = 1; i < lines.length; i++) {
      assert.equal(lines[i].from, lines[i - 1].to);
      assert.equal(lines[i].dir, -lines[i - 1].dir);
      assert.ok(Math.abs(lines[i].to - lines[i].from) >= 2);
    }
  });

  it("returns nothing for flat, empty, or invalid input", () => {
    assert.equal(kagiLines([], 1).length, 0);
    assert.equal(kagiLines([5, 5, 5], 1).length, 0);
    assert.equal(kagiLines([1, 2, 3], 0).length, 0);
    assert.equal(kagiLines([NaN, 1, NaN, 9], 2).length, 1);
  });
});

describe("point and figure", () => {
  it("prints boxes price reached and reverses after three", () => {
    const cols = pointAndFigure([10, 13.4, 11.2, 10.4, 9.9, 13], 1, 3);
    assert.deepEqual(
      cols.map((c) => [c.dir, c.low, c.high]),
      [
        [1, 11, 13],
        [-1, 10, 12],
        [1, 11, 13],
      ],
    );
  });

  it("starts with an O column on a fall", () => {
    assert.deepEqual(
      pointAndFigure([10, 7.5], 1, 3).map((c) => [c.dir, c.low, c.high]),
      [[-1, 8, 9]],
    );
  });

  it("keeps fractional boxes exact", () => {
    assert.deepEqual(
      pointAndFigure([1, 1.3], 0.1, 3).map((c) => [c.low, c.high]),
      [[11, 13]],
    );
  });

  it("alternates with at least the reversal in every later column", () => {
    const cols = pointAndFigure(walk(5000), 0.5, 3);
    assert.ok(cols.length > 50);
    for (let i = 1; i < cols.length; i++) {
      assert.equal(cols[i].dir, -cols[i - 1].dir);
      assert.ok(cols[i].high - cols[i].low + 1 >= 3);
      if (cols[i].dir < 0) assert.equal(cols[i].high, cols[i - 1].high - 1);
      else assert.equal(cols[i].low, cols[i - 1].low + 1);
    }
  });

  it("rejects a useless box", () => {
    assert.equal(pointAndFigure([1, 9], 0).length, 0);
    assert.equal(pointAndFigure([1, 1.2], 1).length, 0);
  });
});

describe("volume profile", () => {
  it("spreads a bar over its range and keeps the total", () => {
    const p = volumeProfile([{ o: 0, h: 10, l: 0, c: 10, vol: 100 }], 10)!;
    for (const bin of p.bins) assert.ok(Math.abs(bin.total - 10) < 1e-9);
    const rows = walk(400).map((c, i, all) => {
      const o = all[i - 1] ?? c;
      return { o, c, h: Math.max(o, c) + 1, l: Math.min(o, c) - 1, vol: 10 + (i % 9) };
    });
    const q = volumeProfile(rows, 37)!;
    const want = rows.reduce((s, r) => s + r.vol, 0);
    assert.ok(Math.abs(q.bins.reduce((s, b) => s + b.total, 0) - want) < 1e-6);
    assert.ok(Math.abs(q.bins.reduce((s, b) => s + b.up + b.down, 0) - want) < 1e-6);
  });

  it("finds the control level and a value area around it", () => {
    const p = volumeProfile(
      [
        { price: 0, volume: 5 },
        { price: 1.5, volume: 20 },
        { price: 2.5, volume: 50 },
        { price: 3.5, volume: 15 },
        { price: 5, volume: 10 },
      ],
      5,
    )!;
    assert.equal(p.poc, 2);
    assert.deepEqual([p.valueLow, p.valueHigh], [1, 2]);
  });

  it("calls a tick up or down against the one before it", () => {
    const p = volumeProfile(
      [
        { price: 1, v: 1 },
        { price: 2, v: 4 },
        { price: 1, v: 3 },
      ],
      1,
    )!;
    assert.deepEqual([p.bins[0].up, p.bins[0].down], [5, 3]);
  });

  it("survives one price and rows without volume", () => {
    assert.equal(volumeProfile([{ price: 4 }]), null);
    assert.equal(volumeProfile([]), null);
    const p = volumeProfile([{ price: 4, volume: 2 }], 4)!;
    assert.equal(p.total, 2);
    assert.ok(Math.abs(p.bins.reduce((s, b) => s + b.total, 0) - 2) < 1e-9);
  });
});

describe("axis helpers", () => {
  it("rounds a step up and skips gaps in a range", () => {
    assert.deepEqual(
      [0.03, 0.7, 2.2, 6, 130].map((v) => +niceStep(v).toPrecision(3)),
      [0.05, 1, 2.5, 10, 200],
    );
    assert.deepEqual(finiteRange([NaN, 3, -1, Infinity]), { lo: -1, hi: 3, count: 2 });
  });
});
