import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  arcGap,
  bandLayout,
  barCorners,
  candleBox,
  cornerRadii,
  crisp,
  cullAxisLabels,
  fitRadius,
  groupedBarLayout,
  hair,
  layoutArcs,
  ringStack,
  setPixelRatio,
  snap,
} from "../src/draw.ts";
import { enclose, packCircles } from "../src/pack.ts";

const TAU = Math.PI * 2;

describe("layoutArcs", () => {
  it("draws a single full value as a closed circle", () => {
    const [span] = layoutArcs([100], { capacity: 100, gap: 0.4, start: -Math.PI / 2 });
    assert.ok(span);
    assert.ok(Math.abs(span.a1 - span.a0 - TAU) < 1e-9);
  });

  it("keeps the seam gap equal to the gaps between segments", () => {
    const gap = 0.04;
    const spans = layoutArcs([1, 2, 3], { gap, start: 0 });
    const interior = [spans[1].a0 - spans[0].a1, spans[2].a0 - spans[1].a1];
    const seam = spans[0].a0 + TAU - spans[2].a1;
    for (const g of interior) assert.ok(Math.abs(g - gap) < 1e-9);
    assert.ok(Math.abs(seam - gap) < 1e-9);
    const sweeps = spans.map((s) => s.a1 - s.a0);
    assert.ok(Math.abs(sweeps[1] / sweeps[0] - 2) < 1e-9);
    assert.ok(Math.abs(sweeps[2] / sweeps[0] - 3) < 1e-9);
  });

  it("does not leave a trailing gap on an open semicircle", () => {
    const spans = layoutArcs([1, 1, 1], { start: Math.PI, span: Math.PI, gap: 0.08 });
    assert.equal(spans.length, 3);
    assert.ok(Math.abs(spans[0].a0 - Math.PI) < 1e-9);
    assert.ok(Math.abs(spans[2].a1 - TAU) < 1e-9);
    const g0 = spans[1].a0 - spans[0].a1;
    const g1 = spans[2].a0 - spans[1].a1;
    assert.ok(Math.abs(g0 - g1) < 1e-9);
    assert.ok(g0 > 0);
  });

  it("leaves the unfilled part of a partial circle empty", () => {
    const [span] = layoutArcs([25], { capacity: 100, gap: 0.5, start: 0 });
    assert.ok(Math.abs(span.a1 - span.a0 - TAU * 0.25) < 1e-6);
    assert.ok(span.a1 < TAU - 0.5);
  });

  it("drops zeros and clamps an oversized gap budget", () => {
    const spans = layoutArcs([0, 1, 0, 1, 1, 1], { gap: 3, start: 0 });
    assert.equal(spans.length, 4);
    const gaps = [
      spans[1].a0 - spans[0].a1,
      spans[2].a0 - spans[1].a1,
      spans[3].a0 - spans[2].a1,
      spans[0].a0 + TAU - spans[3].a1,
    ];
    for (const g of gaps) {
      assert.ok(Math.abs(g - gaps[0]) < 1e-9);
      assert.ok(g < 0.4);
      assert.ok(g > 0);
    }
    for (const span of spans) assert.ok(span.a1 - span.a0 > 0.5);
  });

  it("converts a pixel gap into radians", () => {
    assert.equal(arcGap(0, 2), 0);
    assert.ok(Math.abs(arcGap(100, 2) - 0.02) < 1e-12);
  });
});

describe("corner and bar layout", () => {
  it("caps radius so a short bar cannot become a pill", () => {
    assert.equal(fitRadius(120, 10, 8), 3.2);
    assert.equal(fitRadius(4, 4, 6), 1.28);
    assert.equal(fitRadius(1.5, 40, 4), 0);
    assert.equal(fitRadius(80, 40, 4), 4);
  });

  it("keeps adjacent corner radii inside the rectangle", () => {
    const [tl, tr, br, bl] = cornerRadii(10, 6, { tl: 8, tr: 8, br: 8, bl: 8 });
    assert.ok(tl + tr <= 10 + 1e-9);
    assert.ok(bl + br <= 10 + 1e-9);
    assert.ok(tl + bl <= 6 + 1e-9);
    assert.ok(tr + br <= 6 + 1e-9);
    const flat = cornerRadii(40, 16, { tl: 4, tr: 4, br: 0, bl: 0 });
    assert.equal(flat[2], 0);
    assert.equal(flat[3], 0);
    assert.ok(flat[0] > 0 && flat[1] > 0);
  });

  it("spaces bars evenly, including tiny and crowded plots", () => {
    const even = bandLayout(360, 8, 0.72);
    assert.ok(Math.abs(even.size + even.gap - even.slot) < 1e-9);
    assert.ok(even.gap > 0 && even.size > even.gap);
    const crowded = bandLayout(48, 40, 0.72);
    assert.ok(crowded.size > 0);
    assert.ok(crowded.size <= crowded.slot + 1e-9);
    const wide = bandLayout(2000, 2, 0.72);
    assert.ok(Math.abs(wide.slot - 1000) < 1e-9);
  });

  it("keeps grouped series inside each group", () => {
    for (const series of [1, 2, 4, 8]) {
      const g = groupedBarLayout(640, 6, series);
      const used = series * g.bar + Math.max(0, series - 1) * g.innerGap;
      assert.ok(used <= g.slot + 1e-6);
      assert.ok(g.bar > 0);
      assert.ok(g.pad >= -1e-9);
    }
  });

  it("gives concentric rings one thickness and one gap", () => {
    const rings = ringStack(18, 140, 5, 3);
    assert.equal(rings.length, 5);
    for (const ring of rings) assert.ok(Math.abs(ring.width - rings[0].width) < 1e-9);
    const gap = rings[0].inner - rings[1].outer;
    assert.ok(gap > 0 && gap <= 3 + 1e-9);
    for (let i = 1; i < rings.length - 1; i++) {
      assert.ok(Math.abs(rings[i].inner - rings[i + 1].outer - gap) < 1e-9);
    }
    assert.ok(Math.abs(rings[0].outer - 140) < 1e-9);
    assert.ok(rings[rings.length - 1].inner >= 18 - 1e-6);
    assert.equal(ringStack(40, 42, 6).length, 0);
  });
});

describe("cullAxisLabels", () => {
  it("drops a middle label that would collide with the last label", () => {
    const keep = cullAxisLabels([20, 10, 30], [0, 40, 55], ["left", "center", "right"], 8);
    assert.deepEqual(keep, [true, false, true]);
  });

  it("keeps labels that have room", () => {
    const keep = cullAxisLabels([10, 10, 10], [0, 40, 80], ["left", "center", "right"], 8);
    assert.deepEqual(keep, [true, true, true]);
  });
});

describe("pixel grid", () => {
  const onGrid = (v: number, ratio: number) => Math.abs(v * ratio - Math.round(v * ratio)) < 1e-6;

  it("puts lines, boxes, and candles on whole device pixels at any scaling", () => {
    for (const ratio of [1, 1.1, 1.25, 1.5, 1.75, 2, 2.625, 3]) {
      setPixelRatio(ratio);
      for (const v of [0.2, 10.4, 33.33, 100.7]) {
        assert.ok(onGrid(snap(v), ratio), `snap ${v} at ${ratio}`);
        assert.ok(onGrid(crisp(v) - hair() / 2, ratio), `crisp ${v} at ${ratio}`);
        const candle = candleBox(v, 9.3);
        assert.ok(onGrid(candle.x, ratio) && onGrid(candle.w, ratio), `candle ${v} at ${ratio}`);
        assert.ok(Math.abs(candle.x + candle.w / 2 - candle.mid) < 1e-6, "wick in the middle of the body");
      }
      assert.ok(hair() * ratio >= 1 && onGrid(hair(2), ratio));
    }
    setPixelRatio(1);
  });

  it("rounds a bar only at its free end", () => {
    assert.deepEqual(barCorners(20, 50, 4, "up"), { tl: 4, tr: 4 });
    assert.deepEqual(barCorners(20, 50, 4, "down"), { bl: 4, br: 4 });
    assert.deepEqual(barCorners(20, 50, 4, "right"), { tr: 4, br: 4 });
  });
});

describe("packCircles", () => {
  it("packs without overlap and inside the enclosing circle", () => {
    const sizes = [30, 22, 18, 12, 9, 9, 5, 3, 3, 1];
    const spots = sizes.map((r) => ({ x: 0, y: 0, r }));
    packCircles(spots);
    const hull = enclose(spots);
    spots.forEach((a, i) => {
      assert.ok(Math.hypot(a.x - hull.x, a.y - hull.y) + sizes[i] <= hull.r + 1e-3, `circle ${i} inside`);
      for (let k = 0; k < i; k++) {
        assert.ok(
          Math.hypot(a.x - spots[k].x, a.y - spots[k].y) >= sizes[i] + sizes[k] - 1e-3,
          `${i} on ${k}`,
        );
      }
    });
  });
});
