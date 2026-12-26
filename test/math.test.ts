import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clamp,
  finite,
  fmtNum,
  hexToRgb,
  indexBySlot,
  isSafeColor,
  largestRemainder,
  maxOf,
  meanOf,
  minOf,
  nearestIndexByRatio,
  niceMax,
  safeDiv,
  stdevOf,
  sumOf,
} from "../src/math.ts";

describe("math", () => {
  it("clamps non-finite and inverted ranges", () => {
    assert.equal(clamp(Number.NaN, 0, 1), 0);
    assert.equal(clamp(5, 0, 1), 1);
    assert.equal(clamp(-2, 0, 1), 0);
    assert.equal(clamp(4, 5, 1), 5);
  });

  it("picks nice axis maxima", () => {
    assert.equal(niceMax(0), 1);
    assert.equal(niceMax(Number.NaN), 1);
    assert.equal(niceMax(23), 50);
    assert.equal(niceMax(100), 100);
    assert.equal(niceMax(-40), -50);
  });

  it("reduces only finite numbers", () => {
    assert.equal(maxOf([1, Number.NaN, 4, Infinity], 0), 4);
    assert.equal(maxOf([], 7), 7);
    assert.equal(minOf([3, -2, Number.NaN], 0), -2);
    assert.equal(sumOf([1, "x", 2, Number.NaN]), 3);
    assert.equal(meanOf([]), null);
    assert.equal(meanOf([2, 4, Number.NaN]), 3);
    assert.equal(stdevOf([1]), 0);
    assert.equal(stdevOf([2, 4]), Math.sqrt(2));
  });

  it("divides safely", () => {
    assert.equal(safeDiv(1, 0, -1), -1);
    assert.equal(safeDiv(Number.NaN, 2, 5), 5);
    assert.equal(safeDiv(10, 4), 2.5);
  });

  it("formats magnitudes without scientific noise", () => {
    assert.equal(fmtNum(Number.NaN), "–");
    assert.equal(fmtNum(1500), "1.5k");
    assert.equal(fmtNum(-2_000_000), "-2M");
    assert.equal(fmtNum(12.34), "12.3");
    assert.equal(fmtNum(999.7), "1k");
    assert.equal(fmtNum(999_999), "1M");
    assert.equal(fmtNum(-999_999_999), "-1B");
    assert.equal(fmtNum(2.5e12), "2.5T");
  });

  it("parses hex and rejects injected colors", () => {
    assert.deepEqual(hexToRgb("#0f766e"), { r: 15, g: 118, b: 110 });
    assert.equal(isSafeColor("#1fa8a0"), true);
    assert.equal(isSafeColor("red"), false);
    assert.equal(isSafeColor("expression(alert(1))"), false);
    assert.equal(isSafeColor("rgba(1,2,3,0.5)"), true);
    assert.equal(finite("3", 1), 1);
    assert.equal(finite(3, 1), 3);
  });

  it("hits the nearest point and the owning slot", () => {
    assert.equal(nearestIndexByRatio(0, 100, 0), -1);
    assert.equal(nearestIndexByRatio(0, 100, 1), 0);
    assert.equal(nearestIndexByRatio(100, 100, 5), 4);
    assert.equal(nearestIndexByRatio(-40, 100, 5), -1);
    assert.equal(nearestIndexByRatio(0, 0, 5), -1);
    assert.equal(indexBySlot(30, 10, 20, 4), 1);
    assert.equal(indexBySlot(0, 10, 20, 0), -1);
  });

  it("rounds parts so they sum to the target", () => {
    const parts = largestRemainder([1, 1, 1], 100);
    assert.equal(
      parts.reduce((a, b) => a + b, 0),
      100,
    );
    assert.deepEqual(largestRemainder([0, 0], 100), [0, 0]);
    assert.deepEqual(largestRemainder([Number.NaN, -2, 4], 10), [0, 0, 10]);
  });
});
