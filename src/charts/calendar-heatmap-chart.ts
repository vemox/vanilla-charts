import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  cellBox,
  dateLabel,
  maxOf,
  measureText,
  mixColor,
  roundRect,
  snap,
  timeOf,
} from "../core.ts";

type Row = Record<string, any>;

const DAY = 86_400_000;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

function weekday(time: number): number {
  return (new Date(time).getUTCDay() + 6) % 7;
}

/** Activity per day across the weeks. Rows: `{ date, value }`. */
export class CalendarHeatmapChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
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

  /** Square cells, as large as both directions allow, centered. */
  private grid(): { x: number; y: number; cell: number; weeks: number } {
    const weeks = Math.max(1, this.weeks);
    const names = this.monday > 0 ? 30 : 0;
    const cell = Math.max(1, Math.min((this.w - names - 8) / weeks, (this.h - 52) / this.days, 30));
    const x = snap((this.w - names - cell * weeks) / 2 + names);
    const y = snap((this.h - cell * this.days) / 2);
    return { x, y, cell: cell >= 8 ? Math.floor(cell) : cell, weeks };
  }

  override updateHover(): void {
    const { x, y, cell, weeks } = this.grid();
    const week = Math.floor((this.mx - x) / cell);
    const day = Math.floor((this.my - y) / cell);
    this.hoverIdx =
      week >= 0 && day >= 0 && week < weeks && day < this.days
        ? this.rows().findIndex((row) => row.week === week && row.day === day)
        : -1;
  }

  /** Four steps of one color, and the track for zero. */
  private shade(share: number): string {
    if (!(share > 0)) return this.track;
    const step = Math.min(4, Math.max(1, Math.ceil(share * 4)));
    return mixColor(this.theme.marker, this.theme.good, [0.3, 0.5, 0.74, 1][step - 1]);
  }

  override render(): void {
    const { ctx } = this;
    const rows = this.rows();
    ctx.clearRect(0, 0, this.w, this.h);
    const { x, y, cell, weeks } = this.grid();
    const most = maxOf(rows.map((row) => row.value)) || 1;
    rows.forEach((d, i) => {
      const box = cellBox(x + d.week * cell, y + d.day * cell, cell, cell);
      if (!(box.w > 0) || !(box.h > 0)) return;
      roundRect(ctx, box.x, box.y, box.w, box.h, box.r);
      ctx.fillStyle = this.shade(d.value / most);
      ctx.fill();
      this.outline(i);
    });
    ctx.font = this.font;
    ctx.fillStyle = this.theme.muted;
    if (this.monday > 0 && cell >= 8) {
      ctx.textBaseline = "middle";
      ctx.textAlign = "right";
      const every = cell >= 15 ? 1 : 2;
      DAYS.forEach((name, day) => {
        if (day % every === 0) ctx.fillText(name, x - 8, y + (day + 0.5) * cell);
      });
    }
    if (this.monday > 0) {
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      let free = -Infinity;
      let month = -1;
      for (let week = 0; week < weeks; week++) {
        const time = this.monday + week * 7 * DAY;
        const now = new Date(time).getUTCMonth();
        const at = x + week * cell;
        if (now === month) continue;
        month = now;
        if (at < free || at + 22 > this.w) continue;
        ctx.fillText(MONTH.format(time), at, y - 8);
        free = at + 30;
      }
    }
    if (cell * this.days + 52 > this.h) return;
    // Key: from zero to the largest value.
    const size = 11;
    const top = snap(y + cell * this.days + 12);
    const right = snap(x + weeks * cell - 2);
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    const high = this.short(most);
    ctx.fillText(high, right, top + size / 2 + 0.5);
    const start = snap(right - measureText(ctx, this.font, high) - 8 - 5 * (size + 3));
    for (let i = 0; i < 5; i++) {
      roundRect(ctx, start + i * (size + 3), top, size, size, 2);
      ctx.fillStyle = this.shade(i / 4);
      ctx.fill();
    }
    ctx.fillStyle = this.theme.muted;
    ctx.fillText("0", start - 6, top + size / 2 + 0.5);
  }
}
