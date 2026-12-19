import { ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class OneDimHeatmapChart extends ChartBase<Row> {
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

  override updateHover(): void {
    const w = this.w - 40;
    const n = this.data.length;
    if (!(w > 0) || !(n > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const midY = this.h / 2;
    if (this.my < midY - 20 || this.my > midY + 20) {
      this.hoverIdx = -1;
      return;
    }
    const slot = w / n;
    const i = Math.floor((this.mx - 20) / slot);
    this.hoverIdx = i >= 0 && i < n ? i : -1;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - 40;
    const slot = w / this.data.length;
    const midY = this.h / 2;
    const axis = this.yScale();
    this.drawRowLabels(20, midY + 22, w);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      if (!Number.isFinite(d.value)) continue;
      const t = axis.inside(d.value);
      const col = this.heatStop(t);
      ctx.fillStyle = hov ? this.theme.fg : rgba(col, 0.35 + t * 0.6);
      ctx.fillRect(20 + i * slot, midY - 20, slot + 0.5, 40);
    }
  }
}
