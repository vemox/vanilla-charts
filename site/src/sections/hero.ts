import { LineChart, type SeriesIndex } from "@vemox/vanilla-charts";
import { find } from "../lib/dom.js";
import Rows from "../lib/rows.worker.ts?worker&inline";
import { currentTheme } from "../lib/theme.js";

interface Batch {
  count: number;
  y: Float32Array;
  index: SeriesIndex;
  spent: number;
  error?: string;
}

const whole = new Intl.NumberFormat("en-US");
const ms = (time: number) => `${time.toFixed(time < 10 ? 1 : 0)} ms`;

/** 100M rows are 400 MB of numbers. Phones and small machines get up to 10M. */
export function roomy(): boolean {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  return memory >= 8 && !matchMedia("(pointer: coarse)").matches;
}

export function mountHero(): void {
  const host = find("[data-hero-plot]");
  const drawn = find("[data-hero-drawn]");
  const time = find("[data-hero-time]");
  const view = find("[data-hero-view]");
  const index = find("[data-hero-index]");
  const picker = find("[data-hero-rows]");
  if (!roomy()) picker.querySelector("[data-large]")?.remove();

  const chart = new LineChart(host, {
    theme: currentTheme(),
    title: "Line chart, one series",
    series: ["Value"],
    padding: { top: 20, right: 0, bottom: 32, left: 52 },
    zoom: true,
  });

  // The numbers below the chart come from the frames it draws, not from a separate test.
  const draw = chart.render;
  const spent: number[] = [];
  chart.render = () => {
    const start = performance.now();
    draw();
    spent.push(performance.now() - start);
    if (spent.length > 24) spent.shift();
    if (chart.rowCount === 0) return;
    const { from, to } = chart.view;
    drawn.textContent = whole.format(chart.vertexCount);
    view.textContent = whole.format(to - from + 1);
    time.textContent = ms([...spent].sort((a, b) => a - b)[spent.length >> 1]);
  };

  const worker = new Rows();
  let shown = 0;
  let wanted = 0;
  const show = (count: number) => {
    wanted = count;
    index.textContent = "Making rows";
    host.setAttribute("aria-busy", "true");
    // Let go of the last rows first. Two sets of a hundred million are 800 MB.
    chart.setData([]);
    worker.postMessage(count);
  };
  worker.addEventListener("message", ({ data }: MessageEvent<Batch>) => {
    if (data.count !== wanted) return;
    host.removeAttribute("aria-busy");
    if (data.error) {
      index.textContent = "Not enough memory";
      const back = picker.querySelector<HTMLInputElement>(`input[value="${shown || 100_000}"]`);
      if (back) back.checked = true;
      if (wanted !== (shown || 100_000)) show(shown || 100_000);
      return;
    }
    shown = data.count;
    spent.length = 0;
    chart.setArrays({ y: data.y, index: data.index });
    chart.replay();
    index.textContent = ms(data.spent);
  });

  picker.addEventListener("change", (event) => {
    const value = Number((event.target as HTMLInputElement).value);
    if (value > 0) show(value);
  });
  // The axis starts where the page text starts.
  const margin = find(".hero");
  new ResizeObserver(() => {
    chart.pad.left = Math.max(40, Math.round(Number.parseFloat(getComputedStyle(margin).paddingLeft)));
    chart.update();
  }).observe(host);

  // A browser can restore the radio from the last visit. Draw what it shows.
  const checked = picker.querySelector<HTMLInputElement>("input:checked");
  show(Number(checked?.value ?? 1_000_000));
}
