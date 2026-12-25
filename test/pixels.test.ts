import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setPixelRatio } from "../src/draw.ts";
import { ColumnPen, columns, fillArea, strokeLine } from "../src/pixels.ts";
import { densityOf } from "../src/stats.ts";

type Box = [number, number, number, number];

function canvas() {
  const boxes: Box[] = [];
  let strokes = 0;
  let fills = 0;
  const ctx = {
    globalAlpha: 1,
    fillStyle: "",
    fillRect: (...box: Box) => boxes.push(box),
    getLineDash: () => [],
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    rect() {},
    stroke: () => strokes++,
    fill: () => fills++,
  };
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    boxes,
    strokes: () => strokes,
    fills: () => fills,
  };
}

describe("lines and areas in columns", () => {
  it("draws one bar for each device column of a jagged line, from its lowest to its highest point", () => {
    setPixelRatio(2);
    const { ctx, boxes, strokes } = canvas();
    const pen = new ColumnPen(ctx, "#fff", 1);
    for (let i = 0; i < 1000; i++) pen.to(i / 100, i % 2 ? 80 : 20);
    pen.end();
    setPixelRatio(1);
    assert.equal(strokes(), 0);
    assert.equal(boxes.length, 20);
    for (const [, y, , h] of boxes) {
      assert.equal(y, 19.5);
      assert.equal(h, 61);
    }
  });

  it("keeps a calm line one path and leaves gaps open", () => {
    const { ctx, boxes, strokes } = canvas();
    const points = Array.from({ length: 400 }, (_, i) => ({ x: i / 10, y: i === 200 ? NaN : 50 + i / 100 }));
    strokeLine(ctx, points, "#fff", 1);
    assert.equal(boxes.length, 0);
    assert.equal(strokes(), 2);
  });

  it("strokes a jagged line in runs, but not one in a translucent color", () => {
    const points = Array.from({ length: 300 }, (_, i) => ({ x: i * 3, y: i % 2 ? 0 : 200 }));
    const solid = canvas();
    strokeLine(solid.ctx, points, "#ffffff", 1);
    assert.ok(solid.strokes() > 3);
    const clear = canvas();
    strokeLine(clear.ctx, points, "rgba(0,0,0,0.5)", 1);
    assert.equal(clear.strokes(), 1);
  });

  it("covers every column of an area once", () => {
    const { ctx, boxes } = canvas();
    const heights = Array.from({ length: 900 }, (_, i) => 20 + ((i * 7) % 13));
    columns(
      ctx,
      900,
      (i) => i / 3,
      (i) => heights[i],
      () => 100,
    );
    const covered = new Float64Array(300);
    for (const [x, , w, h] of boxes) for (let c = 0; c < w; c++) covered[x + c] += h;
    covered.forEach((sum, c) => {
      const mean = (heights[c * 3] + heights[c * 3 + 1] + heights[c * 3 + 2]) / 3;
      assert.ok(Math.abs(sum - (100 - mean)) < 1e-9, `column ${c}`);
    });
  });

  it("fills few points as one path", () => {
    const { ctx, boxes, fills } = canvas();
    const top = [0, 100, 200].map((x) => ({ x, y: 10 }));
    for (const join of ["straight", "smooth", "step"] as const) fillArea(ctx, top, 50, "#fff", join);
    assert.equal(fills(), 3);
    assert.equal(boxes.length, 0);
  });
});

describe("density", () => {
  it("of many values is that of the values one by one", () => {
    const values = Array.from({ length: 4000 }, (_, i) => Math.sin(i) * 10 + (i % 5 === 0 ? 40 : 0));
    const got = densityOf(values, 40);
    assert.ok(got);
    const n = values.length;
    const mean = values.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
    const width = 1.06 * sd * n ** -0.2;
    const raw = got.curve.map((_, i) => {
      const x = got.lo + (i / 39) * (got.hi - got.lo);
      return values.reduce((sum, v) => sum + Math.exp(-0.5 * ((x - v) / width) ** 2), 0);
    });
    const peak = Math.max(...raw);
    got.curve.forEach((v, i) => assert.ok(Math.abs(v - raw[i] / peak) < 2e-3, `point ${i}`));
  });
});
