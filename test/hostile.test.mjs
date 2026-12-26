import assert from "node:assert/strict";
import { test } from "node:test";
import { size } from "./dom.mjs";
import { bad, draw, mount, rowsOf, texts } from "./draw.mjs";

const { CHART_REGISTRY, Engine } = await import("../src/index.ts");
const errors = [];
Engine.onError = (error) => errors.push(error);

test("missing fields do not throw or draw at NaN", () => {
  errors.length = 0;
  const failed = [];
  for (const entry of CHART_REGISTRY) {
    for (const rows of [
      [{}],
      [{}, {}, {}],
      [{ label: "A", value: null }, { label: "B" }, { x: "C", y: null, values: [null, 2] }],
    ]) {
      const chart = mount(entry, { data: rows });
      try {
        for (const text of texts(draw(chart))) assert.ok(!bad.test(text), `text "${text}"`);
        for (let x = 20; x < size.w; x += 60) chart.canvas.fire("pointermove", { clientX: x, clientY: 130 });
      } catch (error) {
        failed.push(
          `${entry.key} with ${JSON.stringify(rows)}: ${error.stack.split("\n").slice(0, 2).join(" ")}`,
        );
      }
      chart.destroy();
    }
  }
  assert.deepEqual([...failed, ...errors.map(String)], []);
});

test("NaN and Infinity count as missing", () => {
  const failed = [];
  for (const entry of CHART_REGISTRY) {
    const pictures = [null, NaN, Infinity, -Infinity].map((gap) => {
      const rows = rowsOf(entry);
      let at = 0;
      const punch = (value) => {
        if (typeof value === "number") return at++ % 5 === 2 ? gap : value;
        if (Array.isArray(value)) return value.map(punch);
        if (value && typeof value === "object")
          return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, punch(item)]));
        return value;
      };
      const other = mount(entry, { data: rows.map(punch) });
      try {
        return JSON.stringify(draw(other));
      } catch (error) {
        return String(error.stack).split("\n").slice(0, 3).join(" ");
      } finally {
        other.destroy();
      }
    });
    if (new Set(pictures).size > 1 || !pictures[0].startsWith("[")) {
      failed.push(
        `${entry.key}: ${pictures.map((p) => p.slice(0, 160)).find((p) => !p.startsWith("[")) ?? ""}`,
      );
    }
  }
  assert.deepEqual(failed, []);
});

test("every chart answers a pointer with a readable tooltip", () => {
  errors.length = 0;
  const failed = [];
  for (const entry of CHART_REGISTRY) {
    const chart = mount(entry, { data: rowsOf(entry) });
    draw(chart);
    const seen = new Set();
    const marks = new Set();
    const enough = Math.min(6, chart.hoverCount());
    for (let y = 4; y < size.h && marks.size < enough; y += 5) {
      for (let x = 4; x < size.w && marks.size < enough; x += 7) {
        chart.canvas.fire("pointermove", { clientX: x, clientY: y });
        if (chart.hoverIdx < 0) continue;
        marks.add(chart.hoverIdx);
        seen.add(document.body.textContent);
      }
    }
    if (seen.size === 0) failed.push(`${entry.key}: no hover`);
    for (const text of seen)
      if (!text.trim() || bad.test(text)) failed.push(`${entry.key}: tooltip "${text}"`);
    chart.canvas.fire("pointerleave");
    chart.destroy();
  }
  assert.deepEqual([...failed, ...errors.map(String)], []);
});
