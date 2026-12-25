import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { motionOf } from "../src/css-theme.ts";
import { DEFAULT_TIMING, ease, HOLD, HoverFade, mixRows, NO_MOTION, timingOf } from "../src/motion.ts";
import { fixedScale, niceScale, setScaleFrame, type Scale } from "../src/scale.ts";
import { momentText, timeTicks } from "../src/time.ts";

describe("hover fade", () => {
  /** Frames of 16 ms with the pointer on `marks[i]`. Returns how far the other marks stepped back. */
  const film = (marks: number[]) => {
    const fade = new HoverFade();
    return marks.map((mark, i) => {
      fade.step(mark, 1000 + i * 16, 16, 140);
      return fade.dim;
    });
  };

  it("never lets the other marks flash while the pointer crosses a gap", () => {
    const on = Array<number>(30).fill(3);
    const dims = film([...on, -1, -1, -1, 4, 4, 4, -1, -1, 5, 5]);
    assert.equal(dims[29], 1);
    assert.ok(dims.slice(29).every((dim) => dim === 1));
  });

  it("changes in small steps", () => {
    const dims = film([...Array<number>(30).fill(0), ...Array<number>(60).fill(-1)]);
    let before = 0;
    for (const dim of dims) {
      assert.ok(Math.abs(dim - before) < 0.4, `a jump of ${dim - before}`);
      before = dim;
    }
    assert.equal(dims.at(-1), 0);
  });

  it("switches at once without a duration, but still holds over a gap", () => {
    const fade = new HoverFade();
    fade.step(2, 1000, 16, 0);
    assert.equal(fade.of(2), 1);
    assert.equal(fade.step(-1, 1016, 16, 0), true);
    assert.equal(fade.of(2), 1);
    fade.step(-1, 1016 + HOLD + 1, 16, 0);
    assert.equal(fade.of(2), 0);
  });
});

describe("timing", () => {
  it("reads CSS", () => {
    assert.deepEqual(motionOf({}), DEFAULT_TIMING);
    assert.equal(motionOf({ "--charts-animation": "none" }), NO_MOTION);
    const own = motionOf({
      "--charts-enter-duration": "0.3s",
      "--charts-hover-duration": "80ms",
      "--charts-easing": "linear",
    });
    assert.deepEqual(
      [own.enter, own.hover, own.update, own.easing],
      [300, 80, DEFAULT_TIMING.update, "linear"],
    );
    assert.deepEqual(motionOf({ "--charts-enter-duration": "soon" }), DEFAULT_TIMING);
  });

  it("lets the option win over CSS", () => {
    assert.equal(timingOf(false, DEFAULT_TIMING).enter, 0);
    assert.equal(timingOf({ enter: 90 }, DEFAULT_TIMING).enter, 90);
    assert.equal(timingOf({ enter: 90 }, DEFAULT_TIMING).hover, DEFAULT_TIMING.hover);
  });

  it("eases from 0 to 1", () => {
    for (const kind of ["linear", "ease-out", "ease-in-out"] as const) {
      assert.equal(ease(0, kind), 0);
      assert.equal(ease(1, kind), 1);
      assert.equal(ease(7, kind), 1);
    }
  });
});

describe("a change of rows", () => {
  it("moves numbers and keeps names, groups, and dates", () => {
    const day = new Date(0);
    const from = [{ label: "a", y: 0, group: 0, values: [0, 10], at: new Date(9) }];
    const to = [
      { label: "b", y: 10, group: 2, values: [10, 0], at: day },
      { label: "c", y: 3, group: 1, values: [1], at: day },
    ];
    const half = mixRows(from, to, 0.5);
    assert.deepEqual(half[0], { label: "b", y: 5, group: 2, values: [5, 5], at: day });
    assert.equal(half[1], to[1]);
  });

  it("moves the marks between two axes and shows the new labels", () => {
    const from: Scale[] = [];
    setScaleFrame(1, from);
    niceScale(0, 10);
    const to: Scale[] = [];
    setScaleFrame(1, to);
    niceScale(0, 100);
    setScaleFrame(1, null, { from, to, t: 0 });
    const start = niceScale(0, 100);
    assert.equal(start.at(10), 1);
    assert.equal(start.hi, 100);
    setScaleFrame(1, null, { from, to, t: 1 });
    assert.equal(niceScale(0, 100).at(10), 0.1);
    setScaleFrame(1);
  });

  it("grows from the zero line", () => {
    setScaleFrame(0.5);
    const axis = fixedScale(-10, 10);
    assert.equal(axis.at(0), 0.5);
    assert.equal(axis.at(10), 0.75);
    assert.equal(axis.at(-10), 0.25);
    setScaleFrame(1);
    assert.equal(axis.at(10), 1);
  });
});

describe("time axis", () => {
  it("picks round times for every width of view", () => {
    const start = Date.UTC(2026, 0, 1);
    const texts = (length: number) => timeTicks(start, start + length, 5).map(({ text }) => text);
    assert.deepEqual(texts(5 * 60_000), ["Jan 1", "00:01", "00:02", "00:03", "00:04", "00:05"]);
    assert.equal(texts(4000)[1], "00:00:01");
    assert.equal(texts(86_400_000 * 300)[0], "Jan 2026");
    assert.equal(texts(86_400_000 * 365 * 12)[0], "2030");
    for (const length of [3, 70, 9e3, 8e5, 4e7, 9e9, 7e11, 9e13]) {
      const count = texts(length).length;
      assert.ok(count >= 1 && count <= 9, `${count} ticks for ${length} ms`);
    }
    assert.deepEqual(timeTicks(5, 5, 5), []);
  });

  it("names a moment", () => {
    assert.equal(momentText(Date.UTC(2026, 11, 25, 18, 5, 9), 1000), "Dec 25, 2026, 18:05:09");
    assert.equal(momentText(Date.UTC(2026, 11, 25), 86_400_000), "Dec 25, 2026");
    assert.equal(momentText(NaN, 1), "–");
  });
});
