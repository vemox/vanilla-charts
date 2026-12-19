import {
  niceScale,
  type Scale,
  fixedScale,
  dateLabel,
  minOf,
  timeOf,
  ChartBase,
  roundRect,
  bandLayout,
  fitRadius,
  maxOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class GanttChart extends ChartBase<Row> {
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
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const padLeft = this.gutter(90),
      w = this.w - padLeft - 16,
      h = this.h - 30;
    const band = bandLayout(h, data.length, 0.62);
    if (!(band.slot > 0)) return;
    const axis = this.axis();
    const i = Math.floor((this.my - 10) / band.slot);
    if (i < 0 || i >= data.length) return;
    const y = 10 + band.slot * i + (band.slot - band.size) / 2;
    if (this.my < y - 2 || this.my > y + band.size + 2) return;
    const bx = padLeft + axis.at(data[i].start) * w,
      bw = (data[i].dur / (axis.hi - axis.lo || 1)) * w;
    if (this.mx >= bx - 2 && this.mx <= bx + Math.max(bw, 0) + 2) this.hoverIdx = i;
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
    const padLeft = this.gutter(90);
    const w = this.w - padLeft - 16,
      h = this.h - 30;
    const band = bandLayout(h, this.data.length, 0.62);
    const axis = this.axis();
    ctx.strokeStyle = this.theme.grid;
    ctx.lineWidth = 1;
    for (let g = 0; g <= axis.steps; g++) {
      const gx = padLeft + (g / axis.steps) * w;
      ctx.beginPath();
      ctx.moveTo(gx, 10);
      ctx.lineTo(gx, 10 + h);
      ctx.stroke();
    }
    this.drawTimeAxis(padLeft, 4 + h, w, axis, data[0].dated);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const y = 10 + band.slot * i + (band.slot - band.size) / 2,
        bh = band.size;
      const bx = padLeft + axis.at(d.start) * w,
        bw = (d.dur / (axis.hi - axis.lo || 1)) * w;
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(d.label, padLeft - 16), padLeft - 10, y + bh / 2);
      if (!Number.isFinite(bx + bw)) continue;
      const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      ctx.globalAlpha = hov ? 1 : 0.9;
      roundRect(ctx, bx, y, Math.max(bw, 0), bh, fitRadius(bw, bh, this.barRadius));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
