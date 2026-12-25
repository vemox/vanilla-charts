import { LineChart } from "@vemox/vanilla-charts";
import { find } from "../lib/dom.js";
import { RowMakers } from "../lib/rows.js";
import { currentTheme } from "../lib/theme.js";
import { wave } from "../lib/wave.js";

const whole = new Intl.NumberFormat("en-US");
const ms = (time: number) => `${time.toFixed(time < 10 ? 1 : 0)} ms`;

export function mountHero(): void {
  const host = find("[data-hero-plot]");
  const drawn = find("[data-hero-drawn]");
  const time = find("[data-hero-time]");
  const view = find("[data-hero-view]");
  const index = find("[data-hero-index]");
  const picker = find("[data-hero-rows]");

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

  const makers = new RowMakers();
  let shown = 0;
  const show = async (count: number) => {
    index.textContent = "Working";
    host.setAttribute("aria-busy", "true");
    try {
      const rows = await makers.make(count);
      if (!rows) return;
      spent.length = 0;
      // Only the index stays in memory, 21 MB for a hundred million rows. The chart asks for the
      // rows around the view once it is close enough to show single ones.
      const read = (from: number, to: number) => wave(new Float32Array(to - from), from, count);
      chart.setArrays({ index: rows.index, read });
      if (shown === 0) chart.replay();
      shown = count;
      index.textContent = ms(rows.spent);
    } catch {
      index.textContent = "Not enough memory";
      const back = picker.querySelector<HTMLInputElement>(`input[value="${shown}"]`);
      if (back) back.checked = true;
    }
    host.removeAttribute("aria-busy");
  };

  picker.addEventListener("change", (event) => {
    const value = Number((event.target as HTMLInputElement).value);
    if (value > 0) void show(value);
  });
  // The axis starts where the page text starts.
  const margin = find(".hero");
  new ResizeObserver(() => {
    chart.pad.left = Math.max(40, Math.round(Number.parseFloat(getComputedStyle(margin).paddingLeft)));
    chart.update();
  }).observe(host);

  // A browser can restore the radio from the last visit. Draw what it shows.
  const checked = picker.querySelector<HTMLInputElement>("input:checked");
  void show(Number(checked?.value ?? 100_000_000));
}
