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

/** Two groups mirrored over the same age bands. Rows: `{ label, values }`. */
export class PopulationPyramidChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Population Pyramid", "poppyramid", { streamable: false, showStats: false, ...options });
    this.nameSeries(["Male", "Female"], [6, 5]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    const groups = ["0-9", "10-19", "20-29", "30-39", "40-49", "50-59", "60-69", "70+"];
    for (let i = 0; i < groups.length; i++)
      this.data.push({
        label: groups[i],
        values: [Math.round(Math.random() * 40 + 10), Math.round(Math.random() * 40 + 10)],
      });
  }

  override shape(row: Row, index: number): Row {
    const [left, right] = [0, 1].map((i) => Math.max(0, Number(row.values?.[i]) || 0));
    return { ...super.shape(row, index), left, right };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.unhidden([
      { label: this.series[0] + ": " + this.fmt(item.left), color: PALETTE[6].a },
      { label: this.series[1] + ": " + this.fmt(item.right), color: PALETTE[5].a },
    ]);
  }

  override updateHover(): void {
    const { top, bottom } = this.pad;
    this.hoverIdx = slotAt(this.my, top, this.h - top - bottom, this.data.length);
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const cx = this.w / 2;
    const w = this.w / 2 - 12;
    const h = this.h - PAD.top - PAD.bottom;
    const band = bandLayout(h, this.data.length, 0.74);
    const maxV = maxOf(data.map((d: Row) => Math.max(d.left, d.right))) || 1;
    const step = this.labelStep(band.slot);
    const colM = this.pale(PALETTE[6].a, 0),
      colF = this.pale(PALETTE[5].a, 1);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = FONT;
    ctx.fillStyle = this.theme.muted;
    for (let i = 0; i < this.data.length; i++) {
      const cy = PAD.top + band.slot * i + band.slot / 2;

      ctx.fillStyle = this.theme.muted;
      if (i % step === 0) ctx.fillText(data[i].label, cx, cy);
      const mw = (data[i].left / maxV) * (w - 30) * this.growth,
        fw = (data[i].right / maxV) * (w - 30) * this.growth;
      const bh = band.size;
      ctx.globalAlpha = this.focus(i);
      if (mw > 0.5 && this.strength(0) > 0) {
        roundRect(ctx, cx - 30 - mw, cy - bh / 2, mw, bh, barCorners(mw, bh, this.barRadius, "left"));
        ctx.fillStyle = colM;
        ctx.fill();
      }
      if (fw > 0.5 && this.strength(1) > 0) {
        roundRect(ctx, cx + 30, cy - bh / 2, fw, bh, barCorners(fw, bh, this.barRadius, "right"));
        ctx.fillStyle = colF;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
}
