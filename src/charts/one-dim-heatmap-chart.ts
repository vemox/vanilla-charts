import { ChartBase, type ChartOptions, type Entrance, type TooltipRow, fillBox } from "../core.ts";

type Row = Record<string, any>;

/** One measure as a strip of color. Rows: `{ x, value }`. */
export class OneDimHeatmapChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "1D Heatmap", "onedheatmap", { streamable: false, showStats: false, ...options });
    this.yField = "value";
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 40; i++) this.data.push({ x: i + 1, value: Math.round(Math.random() * 100) });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.heatStop(this.yScale().inside(item.value)) }];
  }

  /** Half the height of the strip. */
  private get reach(): number {
    return Math.round(Math.min(52, this.h * 0.26));
  }

  override updateHover(): void {
    const w = this.w - 16;
    const n = this.data.length;
    if (!(w > 0) || !(n > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const midY = this.h / 2 - 8;
    if (this.my < midY - this.reach || this.my > midY + this.reach) {
      this.hoverIdx = -1;
      return;
    }
    const slot = w / n;
    const i = Math.floor((this.mx - 8) / slot);
    this.hoverIdx = i >= 0 && i < n ? i : -1;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - 16;
    const slot = w / this.data.length;
    const midY = this.h / 2 - 8;
    const axis = this.yScale();
    this.drawRowLabels(8, midY + this.reach, w, "slot");
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      if (!Number.isFinite(d.value)) continue;
      const t = axis.inside(d.value);
      const col = this.heatStop(t);
      ctx.globalAlpha = this.focus(i);
      ctx.fillStyle = col;
      fillBox(ctx, 8 + i * slot, midY - this.reach, slot - (slot > 4 ? 1 : 0), this.reach * 2);
      ctx.globalAlpha = 1;
    }
  }
}
