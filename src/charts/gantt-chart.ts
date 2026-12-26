import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type Scale,
  type TooltipRow,
  bandLayout,
  dateLabel,
  fitRadius,
  fixedScale,
  maxOf,
  minOf,
  niceScale,
  roundRect,
  slotAt,
  timeOf,
} from "../core.ts";

type Row = Record<string, any>;

/** Tasks by start and duration. Rows: `{ label, start, end }`. */
export class GanttChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Gantt Chart", "ganttchart", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const tasks = ["Research", "Design", "Development", "Testing", "Launch"];
    this.data = [];
    let start = 0;
    for (let i = 0; i < tasks.length; i++) {
      const dur = Math.random() * 8 + 3;
      const s = start + Math.random() * 2;
      this.data.push({ label: tasks[i], start: Math.round(s), end: Math.round(s + dur) });
      start = s + dur * 0.6;
    }
  }

  /** `start` and `end` as numbers, `Date` objects, or ISO date strings. */
  override shape(row: Row, index: number): Row {
    const start = timeOf(row.start);
    const end = row.end == null ? start + (Number(row.duration) || 0) : timeOf(row.end);
    return {
      ...super.shape(row, index),
      start,
      dur: Math.max(0, end - start),
      dated: typeof row.start !== "number",
    };
  }

  private axis(): Scale {
    const rows = this.rows();
    const domain = this.options.xDomain;
    if (domain) return fixedScale(domain[0], domain[1], 6);
    const lo = minOf(rows.map((d) => d.start));
    const hi = maxOf(rows.map((d) => d.start + (d.dur || 0)));
    return rows[0]?.dated ? fixedScale(lo, hi, 6) : niceScale(lo, hi, 6);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: item.dated
          ? `${dateLabel(item.start)} → ${dateLabel(item.start + item.dur)}`
          : `${this.fmt(item.start)} → ${this.fmt(item.start + item.dur)}`,
        color: this.tone(item).a,
      },
    ];
  }

  override updateHover(): void {
    this.hoverIdx = slotAt(this.my, 10, this.h - 34, this.data.length);
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const padLeft = this.gutter(24);
    const w = this.w - padLeft - 16,
      h = this.h - 34;
    const band = bandLayout(h, this.data.length, 0.62);
    const axis = this.axis();
    const step = this.labelStep(band.slot);
    this.drawXGrid(padLeft, 10, w, h, axis);
    this.drawTimeAxis(padLeft, 10 + h, w, axis, data[0].dated);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];

      const col = this.tone(d);
      const y = 10 + band.slot * i + (band.slot - band.size) / 2,
        bh = band.size;
      const bx = padLeft + axis.at(d.start) * w,
        bw = (axis.at(d.start + d.dur) - axis.at(d.start)) * w;
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      if (i % step === 0) ctx.fillText(this.cut(d.label, padLeft - 16), padLeft - 10, y + bh / 2);
      if (!Number.isFinite(bx + bw)) continue;
      ctx.globalAlpha = this.focus(i);
      roundRect(ctx, bx, y, Math.max(bw, 0), bh, fitRadius(bw, bh, this.barRadius));
      ctx.fillStyle = col.a;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
