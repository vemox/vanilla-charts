import {
  finiteRange,
  type Scale,
  timeOf,
  fixedScale,
  ChartBase,
  rgba,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class TimelineChart extends ChartBase<Row> {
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
      if (d < 10 && d < bestD) {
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
    const midY = this.h / 2;
    const axis = this.axis();
    ctx.strokeStyle = this.theme.hairline;
    ctx.beginPath();
    ctx.moveTo(20, midY);
    ctx.lineTo(20 + w, midY);
    ctx.stroke();
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const x = 20 + axis.at(d.t) * w;
      const up = i % 2 === 0;
      const labelY = up ? midY - 34 : midY + 20;
      ctx.strokeStyle = rgba(col.a, 0.6);
      ctx.beginPath();
      ctx.moveTo(x, midY);
      ctx.lineTo(x, up ? midY - 14 : midY + 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, midY, hov ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = col.a;
      ctx.fill();
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 10);
      const half = ctx.measureText(d.label).width / 2;
      ctx.textAlign = x - half < 2 ? "left" : x + half > this.w - 2 ? "right" : "center";
      ctx.textBaseline = up ? "bottom" : "top";
      ctx.fillText(d.label, x, labelY);
    }
  }
}
