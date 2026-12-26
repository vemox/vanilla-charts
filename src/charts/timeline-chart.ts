import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type Scale,
  type TooltipRow,
  crisp,
  finiteRange,
  fixedScale,
  measureText,
  timeOf,
} from "../core.ts";

type Row = Record<string, any>;

const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/** Named events in order. Rows: `{ label, date }`. */
export class TimelineChart extends ChartBase<Row> {
  protected override morphs = false;
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Timeline Chart", "timelinechart", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const dates = ["2021-02-01", "2021-11-15", "2023-03-10", "2024-06-01", "2025-09-20", "2026-10-05"];
    const labels = ["Founded", "Seed round", "Series A", "Product launch", "Series B", "IPO"];
    this.data = labels.map((label, i) => ({ label, date: dates[i] }));
  }

  /** `date` (a `Date` or an ISO string), or a number in `t`. */
  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), t: timeOf(row.date ?? row.t) };
  }

  /** Extents with a little room, so the end labels fit. */
  private axis(): Scale {
    const { lo, hi } = finiteRange(this.rows().map((row) => row.t));
    const domain = this.options.xDomain;
    const room = (hi - lo) * 0.04 || 1;
    return domain ? fixedScale(domain[0], domain[1]) : fixedScale(lo - room, hi + room);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label:
          item.date == null
            ? this.fmt(item.t)
            : new Date(item.t).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" }),
        color: this.tone(item).a,
      },
    ];
  }

  private when(row: Row): string {
    return row.date == null || !Number.isFinite(row.t) ? this.fmt(row.t) : LONG_DATE.format(row.t);
  }

  override updateHover(): void {
    const data = this.rows();

    if (this.data.length === 0) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - 40;
    const axis = this.axis();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const x = 20 + axis.at(data[i].t) * w;
      const d = Math.abs(this.mx - x);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w - 40;
    const midY = Math.round(this.h / 2);
    const axis = this.axis();
    this.rule(20, midY, 20 + w, midY, this.theme.hairline);
    // Labels keep clear of each other. One without room is left to the tooltip.
    const ends = [-Infinity, -Infinity];
    const order = data.map((_, i) => i).sort((a, b) => data[a].t - data[b].t);
    for (const i of order) {
      const d = data[i];
      ctx.globalAlpha = this.focus(i);
      const col = this.tone(d);
      const x = 20 + axis.at(d.t) * w;
      const up = i % 2 === 0;
      const reach = Math.round(Math.min(44, this.h * 0.2));
      const labelY = up ? midY - reach - 20 : midY + reach + 6;
      this.rule(x, midY, x, up ? midY - reach : midY + reach, col.a);
      this.dot(crisp(x), crisp(midY), 6, col.a, 2);
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 11.5);
      const date = this.when(d);
      const width = Math.max(measureText(ctx, ctx.font, d.label), measureText(ctx, this.font, date));
      const start = Math.min(Math.max(x - width / 2, 2), Math.max(2, this.w - width - 2));
      const side = up ? 0 : 1;
      if (start < ends[side] + 8 && i !== this.hoverIdx) continue;
      ends[side] = start + width;
      ctx.textAlign = start > x - width / 2 ? "left" : start < x - width / 2 ? "right" : "center";
      const at = ctx.textAlign === "left" ? start : ctx.textAlign === "right" ? start + width : x;
      ctx.textBaseline = up ? "bottom" : "top";
      ctx.fillText(d.label, at, labelY);
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.font;
      ctx.fillText(date, at, labelY + 15);
    }
    ctx.globalAlpha = 1;
  }
}
