import { LineChart, fmtNum } from "@vemox/vanilla-charts";
import { find, frame } from "../lib/dom.js";
import { currentTheme } from "../lib/theme.js";

interface Row {
  x: number;
  values: [number];
}

const whole = new Intl.NumberFormat("en-US");

/** A slow wave, noise, and three one-row spikes at the same relative places. */
export function heroRows(count: number): Row[] {
  const rows = new Array<Row>(count);
  let seed = 41;
  for (let i = 0; i < count; i++) {
    seed = (seed * 16807) % 2147483647;
    const noise = seed / 2147483647 - 0.5;
    const t = i / count;
    const wave = 42 + Math.sin(t * 9) * 11 + Math.sin(t * 31 + 1) * 5 + Math.sin(t * 83) * 2;
    rows[i] = { x: i, values: [wave + noise * 9] };
  }
  for (const at of [0.19, 0.52, 0.81]) rows[Math.floor(count * at)].values[0] = 89;
  return rows;
}

class HeroLine extends LineChart {
  override tooltipTitle(item: { x: number }): string {
    return `Row ${whole.format(item.x + 1)}`;
  }

  /** The plot runs off the right edge, so the last tick has no room for a label. */
  override drawXLabels(x0: number, y: number, w: number): void {
    const { ctx } = this;
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.textBaseline = "top";
    const steps = this.w < 560 ? 2 : 5;
    for (let i = 0; i < steps; i++) {
      ctx.textAlign = i === 0 ? "left" : "center";
      const row = Math.round((i / steps) * this.data.length);
      ctx.fillText(i === 0 ? "Row 1" : fmtNum(row), x0 + (i / steps) * w, y + 8);
    }
  }
}

export function mountHero(): void {
  const host = find("[data-hero-plot]");
  const drawn = find("[data-hero-drawn]");
  const time = find("[data-hero-time]");
  const hit = find("[data-hero-hit]");
  const rows = find("[data-hero-rows]");
  const chart = new HeroLine(host, {
    theme: currentTheme(),
    title: "Line chart, one series",
    series: ["Value"],
    padding: { top: 20, right: 0, bottom: 32, left: 52 },
  });

  const show = async (count: number) => {
    time.textContent = "Drawing";
    // Let the label paint before the main thread is busy with the rows.
    await frame();
    await frame();
    const data = heroRows(count);
    const start = performance.now();
    chart.setData(data);
    chart.render();
    const spent = performance.now() - start;
    time.textContent = `${spent.toFixed(spent < 10 ? 1 : 0)} ms`;
    drawn.textContent = whole.format(chart.vertexCount);
  };

  rows.addEventListener("change", (event) => {
    const value = Number((event.target as HTMLInputElement).value);
    if (value > 0) void show(value);
  });
  // The axis starts where the page text starts.
  const margin = find(".hero");
  new ResizeObserver(() => {
    chart.pad.left = Math.max(40, Math.round(Number.parseFloat(getComputedStyle(margin).paddingLeft)));
    chart.update();
    requestAnimationFrame(() => (drawn.textContent = whole.format(chart.vertexCount)));
  }).observe(host);

  if (matchMedia("(hover: none)").matches) hit.textContent = "Touch the line";
  const idle = hit.textContent;
  const read = () => {
    const row = chart.data[chart.hoverIdx] as Row | undefined;
    hit.toggleAttribute("data-idle", !row);
    hit.textContent = row ? `Row ${whole.format(row.x + 1)}: ${row.values[0].toFixed(1)}` : idle;
  };
  for (const type of ["pointermove", "pointerdown", "pointerleave", "keydown"]) {
    chart.canvas.addEventListener(type, read);
  }

  // A browser can restore the radio from the last visit. Draw what it shows.
  const checked = rows.querySelector<HTMLInputElement>("input:checked");
  void show(Number(checked?.value ?? 100_000)).then(() => host.setAttribute("data-drawn", ""));
}
