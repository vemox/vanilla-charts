import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  cellBox,
  clamp,
  maxOf,
  mixColor,
  pointInCell,
  roundRect,
} from "../core.ts";

type Row = Record<string, any>;

/** Later periods share the last column. One wrong number must not build a billion of them. */
const LAST = 999;

/** How many of each cohort stay, week by week. Rows: `{ cohort, period, value }`. */
export class CohortRetentionChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Cohort Retention", "cohortretention", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let c = 0; c < 6; c++) {
      let value = 100;
      for (let period = 0; period < 6 - c; period++) {
        if (period > 0) value *= 0.7 + Math.random() * 0.2;
        this.data.push({ cohort: `Week ${c + 1}`, period, value: Math.round(value) });
      }
    }
  }

  override shape(row: Row, index: number): Row {
    const cohort = this.place("cohort", row.cohort, this.options.categories);
    return { ...super.shape(row, index), cohort, period: clamp(Math.floor(Number(row.period)), 0, LAST) };
  }

  private size(): { names: string[]; rows: number; cols: number } {
    const names = this.names("cohort");
    return { names, rows: names.length, cols: maxOf(this.rows().map((row) => row.period)) + 1 };
  }

  override tooltipTitle(item: Row): string {
    return `${this.names("cohort")[item.cohort]}, period ${item.period}`;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.percent(item.value), color: PALETTE[0].a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const size = this.size();
    const padLeft = this.gutter(40, size.names);
    const w = this.w - padLeft - 10,
      h = this.h - 30;
    this.hoverIdx = -1;
    if (!(w > 0) || !(h > 0)) return;
    const cw = w / size.cols,
      ch = h / size.rows;
    const col = Math.floor((this.mx - padLeft) / cw),
      row = Math.floor(this.my / ch);
    if (col < 0 || col >= size.cols || row < 0 || row >= size.rows) return;
    if (!pointInCell(this.mx, this.my, padLeft + col * cw, row * ch, cw, ch)) return;
    for (let i = 0; i < data.length; i++) {
      if (data[i].cohort === row && data[i].period === col) {
        this.hoverIdx = i;
        break;
      }
    }
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const size = this.size();
    const padLeft = this.gutter(40, size.names);
    const w = this.w - padLeft - 10,
      h = this.h - 30;
    const cw = w / size.cols,
      ch = h / size.rows;
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let r = 0; r < size.rows; r++)
      ctx.fillText(this.cut(size.names[r], padLeft - 14), padLeft - 8, r * ch + ch / 2);
    this.drawXLabels(
      padLeft,
      h,
      w,
      Array.from({ length: size.cols }, (_, i) => String(i)),
      "slot",
    );
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const x = padLeft + d.period * cw,
        y = d.cohort * ch;
      const t = clamp(d.value / this.full, 0, 1);
      const box = cellBox(x, y, cw, ch);
      roundRect(ctx, box.x, box.y, box.w, box.h, box.r);
      const fill = mixColor(this.theme.marker, PALETTE[0].a, 0.16 + t * 0.84);
      ctx.fillStyle = fill;
      ctx.fill();
      this.outline(i);
      if (cw > 28) {
        ctx.fillStyle = this.textOn(fill);
        ctx.font = this.textFont(600, cw > 40 ? 11 : 9);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        this.cellText(x + cw / 2, () => ctx.fillText(this.percent(d.value), x + cw / 2, y + ch / 2));
      }
    }
  }
}
