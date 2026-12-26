import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  cellBox,
  maxOf,
  mixColor,
  pointInCell,
  roundRect,
} from "../core.ts";

type Row = Record<string, any>;

/** Recent activity as a strip. Rows: `{ value }`. */
export class SparkHeatStripChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spark Heat Strip", "sparkheatstrip", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 30; i++)
      this.data.push({ value: Math.random() < 0.25 ? 0 : Math.round(Math.random() * 100) });
  }

  override addData(): void {
    this.data.push({ value: Math.random() < 0.25 ? 0 : Math.round(Math.random() * 100) });
    if (this.data.length > 34) this.data.shift();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.theme.good }];
  }

  override updateHover(): void {
    const n = this.data.length;
    if (!(n > 0) || !(this.w > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const slot = this.w / n;
    const i = Math.floor(this.mx / slot);
    if (i < 0 || i >= n || !pointInCell(this.mx, this.my, i * slot, this.h * 0.2, slot, this.h * 0.6)) {
      this.hoverIdx = -1;
      return;
    }
    this.hoverIdx = i;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const slot = this.w / this.data.length;
    const most = maxOf(data.map((d) => d.value)) || 1;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const t = (Number(d.value) || 0) / most;
      const col = t <= 0 ? this.track : mixColor(this.theme.marker, this.theme.good, 0.3 + 0.7 * t);
      const box = cellBox(i * slot, this.h * 0.2, slot, this.h * 0.6);
      roundRect(ctx, box.x, box.y, box.w, box.h, box.r);
      ctx.globalAlpha = this.focus(i);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
