import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Scale,
  type TooltipRow,
  bandLayout,
  fillStackedColumn,
  slotAt,
  sumOf,
} from "../core.ts";

type Row = Record<string, any>;

/** Series stacked into one total per step. Rows: `{ x, values }`. */
export class StackedBarChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override refits = true;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Stacked Bar", "stacked", { maxPts: 10, showStats: false, ...options });
    this.labelMode = "slot";
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 10; i++) this.addData();
  }

  override addData(): void {
    this.data.push({
      x: this.nextX(),
      values: [300, 400, 600].map((base) => Math.round(Math.random() * 500 + base)),
    });
    if (this.data.length > this.maxPts) this.data.shift();
  }

  /** Positive values stack up from zero, negative ones down. */
  private axis(): Scale {
    const sums = this.rows().flatMap((row) => {
      const values: number[] = this.unhidden(row.values ?? []);
      return [sumOf(values.filter((v) => v > 0)), sumOf(values.filter((v) => v < 0))];
    });
    return this.valueScale(sums);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.valueRows(item.values);
  }

  override updateHover(): void {
    const { left, right, top, bottom } = this.pad;
    const w = this.w - left - right;
    const n = this.data.length;
    this.hoverIdx = slotAt(this.mx, left, w, n);
    this.hitSeries("stack", left + ((this.hoverIdx + 0.5) / n) * w, 1, () => (top + this.h - bottom) / 2);
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.axis();
    const span = axis.hi - axis.lo;
    const baseline = PAD.top + h - axis.inside(0) * h;
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    if (axis.lo < 0) {
      this.rule(PAD.left, baseline, PAD.left + w, baseline, this.theme.hairline);
    }
    const band = bandLayout(w, this.data.length, 0.72);
    const barW = band.size;
    const colors = this.series.map((_, s) => this.pale(PALETTE[s % PALETTE.length].a, s));
    for (let i = 0; i < this.data.length; i++) {
      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2;

      const pieces = [];
      const vals2 = data[i].values ?? [];
      for (let s = 0; s < vals2.length; s++) {
        pieces.push({
          size: (vals2[s] / span) * h * this.growth * this.presence(s),
          fillStyle: colors[s] ?? PALETTE[s % PALETTE.length].a,
        });
      }
      ctx.globalAlpha = this.focus(i);
      fillStackedColumn(ctx, bx, baseline, barW, pieces, this.barRadius);
      ctx.globalAlpha = 1;
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
