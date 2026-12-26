import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { blockSize, buildIndex, mergeIndexes, readBlocks, readRange } from "../src/arrays.ts";
import { bandShare, readStretch, sourceOf } from "../src/envelope.ts";

function noise(count: number): Float32Array {
  const out = new Float32Array(count);
  let seed = 9;
  for (let i = 0; i < count; i++) out[i] = (seed = (seed * 16807) % 2147483647) / 2147483647;
  return out;
}

describe("series index", () => {
  it("gives the same range as reading every row", () => {
    const values = noise(100_003);
    values[77_777] = 5;
    values[12] = -3;
    values.fill(NaN, 40_000, 41_000);
    const index = buildIndex(values);
    for (const [from, to] of [
      [0, 100_003],
      [1, 99_999],
      [63, 65],
      [40_010, 40_500],
      [39_990, 41_010],
      [500, 9000],
    ]) {
      const rows = [...values.subarray(from, to)].filter(Number.isFinite);
      const [lo, hi] = readRange(values, index, from, to);
      assert.equal(lo, rows.length ? Math.min(...rows) : Infinity, `${from}–${to}`);
      assert.equal(hi, rows.length ? Math.max(...rows) : -Infinity, `${from}–${to}`);
    }
  });

  it("reads blocks of every size like the rows themselves", () => {
    const values = noise(20_000);
    const index = buildIndex(values);
    for (const size of [2, 32, 64, 128, 256, 512, 4096]) {
      const blocks = readBlocks(values, index, 1, 2, size);
      for (const at of [0, 1]) {
        const rows = [...values.subarray((1 + at) * size, (2 + at) * size)];
        assert.equal(blocks.min[at], Math.min(...rows), `lowest of ${size}`);
        assert.equal(blocks.max[at], Math.max(...rows), `highest of ${size}`);
        const mean = rows.reduce((sum, v) => sum + v, 0) / size;
        assert.ok(Math.abs(blocks.mean[at] - mean) < 1e-5, `mean of ${size}`);
      }
    }
  });

  it("keeps a one-row spike and marks an empty block as a gap", () => {
    const values = new Float64Array(1_000_000);
    values[654_321] = 99;
    values.fill(NaN, 0, 5000);
    const part = readStretch(sourceOf(values), 0, values.length - 1, 1000);
    assert.ok(part.count < 2100, `${part.count} blocks for 1000 pixels`);
    assert.ok(Number.isNaN(part.blocks?.max[0]));
    assert.equal(
      part.blocks?.max.reduce((a, b) => (b > a ? b : a), 0),
      99,
    );
  });

  it("starts blocks at the same rows wherever the view is", () => {
    const source = sourceOf(noise(100_000));
    const a = readStretch(source, 10_000, 60_000, 500, 0);
    const b = readStretch(source, 10_037, 60_037, 500, 0);
    assert.equal(a.size, b.size);
    const shift = b.first - a.first;
    assert.equal(a.blocks?.max[shift + 5], b.blocks?.max[5]);
  });

  it("gives the same index with SIMD as row by row", () => {
    const values = noise(200_037);
    values.fill(NaN, 640, 900);
    values[70_000] = Infinity;
    values[70_001] = -Infinity;
    // A 64-bit array takes the loop in JavaScript.
    const slow = buildIndex(Float64Array.from(values));
    buildIndex(values).levels.forEach((level, i) => {
      assert.deepEqual(level.min, slow.levels[i].min);
      assert.deepEqual(level.max, slow.levels[i].max);
      level.mean.forEach((mean, k) => {
        const other = slow.levels[i].mean[k];
        assert.ok(Object.is(mean, other) || Math.abs(mean - other) < 1e-6, `mean ${k} of level ${i}`);
      });
    });
  });

  it("puts the indexes of pieces together", () => {
    const values = noise(100_003);
    const cuts = [0, 6400, 6464, 64_000, 100_003];
    const parts = cuts.slice(1).map((to, i) => buildIndex(values.subarray(cuts[i], to)));
    assert.deepEqual(mergeIndexes(parts), buildIndex(values));
    assert.deepEqual(mergeIndexes([]), buildIndex([]));
    assert.throws(() => mergeIndexes([buildIndex(noise(100)), buildIndex(noise(64))]), RangeError);
  });

  it("refuses an index of other rows", () => {
    assert.throws(() => sourceOf(noise(100), buildIndex(noise(99))), RangeError);
  });

  it("turns from a line into a band between 4 and 16 rows on a pixel", () => {
    assert.equal(blockSize(1.9), 1);
    assert.equal(blockSize(1000), 512);
    assert.deepEqual(
      [1, 4, 8, 16, 1e6].map((crowd) => bandShare({ crowd, coarse: false })),
      [0, 0, 0.5, 1, 1],
    );
  });
});
