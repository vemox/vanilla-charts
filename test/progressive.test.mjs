/** Billions of rows: a picture from a sample at once, the exact index behind it. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeElement, runFrames } from "./dom.mjs";

const { LineChart, buildIndex } = await import("../src/index.ts");

const rows = (count) =>
  Float32Array.from({ length: count }, (_, i) => (i % 977 === 5 ? NaN : Math.sin(i / 300) * 10 + (i % 7)));

const open = () => new LineChart(new FakeElement("div"), {});

test("a series without an index gets the exact one in the background", async () => {
  const values = rows(700_003);
  const exact = buildIndex(values);
  for (const read of [
    (from, to) => values.subarray(from, to),
    async (from, to) => values.slice(from, to),
    (from, to) => (from > 1000 ? Promise.resolve(values.slice(from, to)) : values.subarray(from, to)),
  ]) {
    const chart = open();
    chart.setArrays({ count: values.length, read });
    runFrames(2);
    assert.equal(chart.rowCount, values.length);
    assert.equal(await chart.indexed, true);
    assert.deepEqual(chart.sources()[0].index, exact);
    chart.destroy();
  }
});

test("the first picture of a billion rows reads about a thousandth of them", () => {
  let seen = 0;
  const chart = open();
  chart.setArrays({
    count: 1e9,
    read: (from, to) => {
      seen += to - from;
      return new Float32Array(to - from).fill(3);
    },
  });
  runFrames(5);
  assert.ok(seen < 2e6, `${seen} rows read`);
  assert.equal(chart.sources()[0].index.levels[0].max[0], 3);
  chart.destroy();
});

test("new rows or no rows end the work on the old ones", async () => {
  const chart = open();
  chart.setArrays({ count: 5e6, read: (from, to) => new Float32Array(to - from) });
  const first = chart.indexed;
  chart.setArrays({ y: [1, 2, 3] });
  assert.equal(await first, false);
  assert.equal(await chart.indexed, true);
  let later = false;
  chart.setArrays({ count: 5e6, read: (from, to) => (later ? null : new Float32Array(to - from)) });
  later = true;
  assert.equal(await chart.indexed, false);
  assert.equal(chart.rowCount, 5e6);
  chart.destroy();
});

test("read needs an index or a count", () => {
  const chart = open();
  assert.throws(() => chart.setArrays({ read: () => null }), /index for each series, or count/);
  assert.throws(() => chart.setArrays({ read: () => null, count: -1 }), TypeError);
  chart.destroy();
});

test("a very long array is drawn from a sample until its index is built", async () => {
  const values = new Float32Array((1 << 26) + 100);
  values[12_345_678] = 50;
  const chart = open();
  chart.setArrays({ y: values });
  runFrames(2);
  assert.equal(await chart.indexed, true);
  const [source] = chart.sources();
  assert.equal(source.index.levels[0].size, 64);
  assert.equal(source.index.levels.at(-1).max.reduce((a, b) => Math.max(a, b)), 50);
  chart.destroy();
});
