import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type Point,
  type TooltipRow,
  fillArea,
  maxOf,
  strokeLine,
} from "../core.ts";

type Row = Record<string, any>;

/** Place of each value, 0 for the largest. Missing values come last. */
function ranksOf(values: readonly unknown[]): number[] {
  const size = values.map((v) => (typeof v === "number" ? v : -Infinity));
  const ranks = new Array<number>(values.length);
  const order = size.map((_, i) => i).sort((a, b) => (size[a] === size[b] ? a - b : size[b] - size[a]));
  order.forEach((index, rank) => {
    ranks[index] = rank;
  });
  return ranks;
}

/** Rank over time as flowing bands. Rows: `{ label, values }`. */
export class BumpAreaChart extends ChartBase<Row> {
  protected override picks = "rows" as const;
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Bump Area Chart", "bumparea", { streamable: false, showStats: false, ...options });

    this.nameSeries("values");
    this.legendFromRows = true;
    this.start();
  }

  override initData(): void {
    this.sampleNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
    this.data = ["Search", "Social", "Direct"].map((label) => ({
      label,
      values: this.sampleNames.map(() => Math.round(Math.random() * 30 + 15)),
    }));
  }

  get periods(): string[] {
    return this.positions();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const last = item.values[item.values.length - 1];
    return [{ label: "latest " + this.fmt(last), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    const p = this.periods.length;
    if (data.length === 0 || p < 2) return;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (!(w > 0) || !(h > 0)) return;
    const t = ((this.mx - PAD.left) / w) * (p - 1);
    if (t < -0.2 || t > p - 1 + 0.2) return;
    const i0 = Math.max(0, Math.min(p - 2, Math.floor(t)));
    const f = Math.min(1, Math.max(0, t - i0));
    const slotH = h / data.length;
    const maxVal = maxOf(data.map((dd: Row) => maxOf(dd.values))) || 1;
    const vals0 = data.map((d: Row) => d.values[i0]);
    const vals1 = data.map((d: Row) => d.values[i0 + 1]);
    const ranks0 = ranksOf(vals0);
    const ranks1 = ranksOf(vals1);
    let best = -1,
      bestD = 1e9;
    for (let s2 = 0; s2 < data.length; s2++) {
      const band = (rank: number, val: number) => {
        const bandH = (val / maxVal) * slotH * 0.75;
        const y0 = PAD.top + rank * slotH + (slotH - bandH) / 2;
        return { y0: y0, y1: y0 + bandH };
      };
      const a = band(ranks0[s2], vals0[s2]),
        b = band(ranks1[s2], vals1[s2]);
      const top = a.y0 + (b.y0 - a.y0) * f,
        bot = a.y1 + (b.y1 - a.y1) * f;
      if (this.my >= Math.min(top, bot) - 4 && this.my <= Math.max(top, bot) + 4) {
        const mid = Math.abs(this.my - (top + bot) / 2);
        if (mid < bestD) {
          bestD = mid;
          best = s2;
        }
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const periods = this.periods;
    const p = periods.length;
    if (p < 2) return this.drawEmpty("Need at least two periods");
    const ranks = periods.map((_, t) => ranksOf(data.map((d: Row) => d.values[t])));
    const slotH = h / this.data.length;
    const maxVal = maxOf(data.map((dd) => maxOf(dd.values))) || 1;
    this.inOrder(this.data.length, (s) => {
      const d = data[s];
      const col = this.tone(d);
      const topPts: Point[] = [],
        botPts: Point[] = [];
      for (let t2 = 0; t2 < p; t2++) {
        const rank = ranks[t2][s];
        const bandH = (d.values[t2] / maxVal) * slotH * 0.75;
        const y0 = PAD.top + rank * slotH + (slotH - bandH) / 2;
        topPts.push({ x: PAD.left + (t2 / (p - 1)) * w, y: y0 });
        botPts.push({ x: PAD.left + (t2 / (p - 1)) * w, y: y0 + bandH });
      }
      ctx.globalAlpha = this.focus(s, 0.25);
      fillArea(ctx, topPts, botPts, col.a, "smooth");
      ctx.globalAlpha = 1;
      // Bands that cross are parted by a line of the card.
      const seam = slotH < 3 ? 0 : Math.min(this.css.gap / 2, slotH / 4);
      strokeLine(ctx, topPts, this.theme.marker, seam, "smooth");
      strokeLine(ctx, botPts, this.theme.marker, seam, "smooth");
    });
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    this.drawXLabels(PAD.left, PAD.top + h, w, periods, "point");
  }
}
