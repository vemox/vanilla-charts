import { niceScale } from "../scale.ts";
import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  bandLayout,
  barCorners,
  maxOf,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Positive and negative values around zero. Rows: `{ label, value }`. */
export class DivergingBarChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Diverging Bar Chart", "divergingbar", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.labelMode = "slot";
    this.nameSeries(["Negative", "Positive"], [3, 2]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    const cats = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
    for (let i = 0; i < cats.length; i++)
      this.data.push({ label: cats[i], value: (Math.random() - 0.5) * 100 });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: (item.value > 0 ? "+" : "") + this.fmt(item.value),
        color: item.value >= 0 ? PALETTE[2].a : PALETTE[3].a,
      },
    ];
  }

  protected override seriesOf(index: number): number {
    return this.rows()[index]?.value >= 0 ? 1 : 0;
  }

  /** Half the axis. Both directions get the same scale. */
  private reach(): number {
    const most = maxOf(this.rows().map((d: Row) => Math.abs(d.value))) || 1;
    return niceScale(0, most * 1.03, 3).hi;
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    this.hoverIdx = slotAt(this.mx, left, this.w - left - right, this.data.length);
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
    const maxAbs = this.reach();
    const midY = PAD.top + h / 2;
    const steps = niceScale(0, maxAbs, 3).steps * 2;
    this.drawGrid(PAD.left, PAD.top, w, h, steps);
    this.drawYLabels(PAD.left, PAD.top, h, maxAbs, steps, "", "", -maxAbs);
    const band = bandLayout(w, this.data.length, 0.66);
    const barW = band.size;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];

      const s = this.seriesOf(i);
      if (this.strength(s) === 0) continue;
      const color = this.pale(PALETTE[s === 1 ? 2 : 3].a, s);
      const bh = (Math.abs(d.value) / maxAbs) * (h / 2) * this.growth;
      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2;
      const by = d.value >= 0 ? midY - bh : midY;
      if (!(bh > 0.5)) continue;
      ctx.globalAlpha = this.focus(i);
      roundRect(ctx, bx, by, barW, bh, barCorners(barW, bh, this.barRadius, d.value < 0 ? "down" : "up"));
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    this.rule(PAD.left, midY, PAD.left + w, midY, this.theme.hairline);
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
