import assert from "node:assert/strict";
import { FakeElement, size } from "./dom.mjs";

/** Same random numbers for every chart, so two charts can be compared. */
export function seed(value) {
  let state = value;
  Math.random = () => (state = (state * 16807) % 2147483647) / 2147483647;
}

export function mount(entry, options) {
  const chart = new entry.Ctor(new FakeElement("div"), options);
  chart.visible = true;
  chart.streamable = false;
  return chart;
}

/** Draw until a simulation or easing has settled, then record one clean frame. */
export function draw(chart) {
  for (let i = 0; i < 900 && (i < 2 || chart.simActive); i++) {
    chart.render();
    chart.tick(0);
  }
  chart.ctx.log.length = 0;
  chart.render();
  return chart.ctx.log.slice();
}

export const texts = (log) => log.filter(([name]) => name === "fillText").map(([, text]) => String(text));
export const bad = /undefined|NaN|null|\[object|Infinity/;

/** Marks far outside the canvas mean a scale that did not follow the data. */
export function checkLog(log, where, room = 60) {
  assert.ok(log.length > 6, `${where}: drew nothing`);
  for (const call of log) {
    for (const value of call.slice(1)) {
      if (typeof value === "number") assert.ok(Number.isFinite(value), `${where}: ${call.join(" ")}`);
    }
  }
  for (const text of texts(log)) assert.ok(!bad.test(text), `${where}: text "${text}"`);
  for (const [name, x, y] of log) {
    if (!["moveTo", "lineTo", "arc", "fillRect"].includes(name)) continue;
    assert.ok(x >= -room && x <= size.w + room, `${where}: ${name} x=${x}`);
    assert.ok(y >= -room && y <= size.h + room, `${where}: ${name} y=${y}`);
  }
}

/** Multiply every measured number. Counters, indexes, and ready-made shares stay as they are. */
const KEEP = new Set(["period", "stage", "day", "week", "t", "count", "height", "ranks"]);
export function scaled(value, by, key) {
  if (typeof value === "number") return KEEP.has(key) ? value : value * by;
  if (Array.isArray(value)) return value.map((item) => (key === "ranks" ? item : scaled(item, by, key)));
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scaled(v, by, k)]));
  return value;
}

const samples = new Map();
export const rowsOf = (entry) => {
  seed(entry.key.length * 101 + 7);
  if (!samples.has(entry.key)) {
    const chart = mount(entry, { sample: true });
    samples.set(entry.key, JSON.stringify(chart.data));
    chart.destroy();
    seed(entry.key.length * 101 + 7);
  }
  return JSON.parse(samples.get(entry.key));
};
