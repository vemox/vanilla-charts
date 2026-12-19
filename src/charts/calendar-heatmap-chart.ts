import {
  timeOf,
  dateLabel,
  maxOf,
  ChartBase,
  rgba,
  roundRect,
  cellBox,
  pointInCell,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

const DAY = 86_400_000;

function weekday(time: number): number {
  return (new Date(time).getUTCDay() + 6) % 7;
}

export class CalendarHeatmapChart extends ChartBase<Row> {
  days = 7;
  private monday = 0;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Calendar Heatmap", "calendarheatmap", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [];
    const start = Date.UTC(2026, 5, 1);
    for (let i = 0; i < 26 * 7; i++) {
      const value = Math.random() < 0.3 ? 0 : Math.ceil(Math.random() * 9);
      this.data.push({ date: new Date(start + i * DAY).toISOString().slice(0, 10), value });
    }
  }

  /** A `date`, or a zero-based `week` and `day`. Weeks start on Monday. */
  override shape(row: Row, index: number): Row {
    if (index === 0) {
      const first = this.data.reduce((lo, item) => Math.min(lo, timeOf(item.date)), Infinity);
      this.monday = Number.isFinite(first) ? first - weekday(first) * DAY : 0;
    }
    const time = timeOf(row.date);
    const dated = Number.isFinite(time);
    const week = dated ? Math.floor((time - this.monday) / (7 * DAY)) : Number(row.week) || 0;
    const day = dated ? weekday(time) : Number(row.day) || 0;
    const value = Number(row.value) || 0;
    const label = dated ? dateLabel(time) : `Week ${week + 1}, day ${day + 1}`;
    return { ...super.shape(row, index), week, day, value, label };
  }

  get weeks(): number {
    return maxOf(this.rows().map((row) => row.week)) + 1;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.theme.good }];
  }

  override updateHover(): void {
    const w = this.w - 30,
      h = this.h - 30;
    const weeks = this.weeks;
    if (!(w > 0) || !(h > 0) || !weeks) {
      this.hoverIdx = -1;
      return;
    }
    const cw = w / weeks,
      ch = h / this.days;
    const wi = Math.floor((this.mx - 20) / cw),
      di = Math.floor((this.my - 16) / ch);
    if (
      wi < 0 ||
      di < 0 ||
      wi >= weeks ||
      di >= this.days ||
      !pointInCell(this.mx, this.my, 20 + wi * cw, 16 + di * ch, cw, ch)
    ) {
      this.hoverIdx = -1;
      return;
    }
    this.hoverIdx = this.rows().findIndex((row) => row.week === wi && row.day === di);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - 30,
      h = this.h - 30;
    const weeks = this.weeks;
    const most = maxOf(data.map((row) => row.value)) || 1;
    const cw = w / weeks,
      ch = h / this.days;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const x = 20 + d.week * cw,
        y = 16 + d.day * ch;
      const hov = i === this.hoverIdx;
      const t = d.value / most;
      const col = !(d.value > 0)
        ? this.track
        : t < 0.3
          ? rgba(this.theme.good, 0.35)
          : t < 0.6
            ? rgba(this.theme.good, 0.6)
            : rgba(this.theme.good, 0.9);
      const box = cellBox(x, y, cw, ch);
      roundRect(ctx, box.x, box.y, box.w, box.h, box.r);
      ctx.fillStyle = hov ? this.theme.fg : col;
      ctx.fill();
    }
  }
}
