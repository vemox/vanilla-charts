import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type Point,
  type TooltipRow,
  clamp,
  drawSmoothPath,
  hair,
  maxOf,
  minOf,
  roundRect,
} from "../core.ts";

type Row = Record<string, any>;

export class SmallMultiplesChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Small Multiples", "smallmultiples", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 6; i++) {
      const series = [];
      let v = Math.random() * 50 + 25;
      for (let k = 0; k < 12; k++) {
        v = clamp(v + (Math.random() - 0.5) * 12, 5, 95);
        series.push(v);
      }
      this.data.push({ label: "Region " + (i + 1), values: series });
    }
  }

  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), values: Array.isArray(row.values) ? row.values : [] };
  }

  /** Columns that keep the panels close to 3:2. */
  private get columns(): number {
    const n = this.data.length;
    const ideal = Math.sqrt((n * this.w) / Math.max(1, this.h) / 1.5);
    return Math.max(1, Math.min(n, n === 6 ? 3 : Math.round(ideal)));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: "Latest " + this.fmt(item.values[item.values.length - 1]), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const cols = this.columns,
      rows = Math.ceil(this.data.length / cols);
    const cw = this.w / cols,
      ch = this.h / rows;
    const c = clamp(Math.floor(this.mx / cw), 0, cols - 1),
      r = clamp(Math.floor(this.my / ch), 0, rows - 1);
    this.hoverIdx = r * cols + c;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const cols = this.columns,
      rows = Math.ceil(this.data.length / cols);
    const cw = this.w / cols,
      ch = this.h / rows;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const col = this.tone(d);
      const cx0 = (i % cols) * cw,
        cy0 = Math.floor(i / cols) * ch;
      const pad = 10;
      ctx.beginPath();
      ctx.globalAlpha = this.focus(i, 0.5);
      ctx.strokeStyle = this.theme.gridStrong;
      ctx.lineWidth = hair(this.css.axisWidth);
      roundRect(ctx, cx0 + 3, cy0 + 3, cw - 6, ch - 6, 6);
      ctx.stroke();
      const maxY = maxOf(d.values),
        minY = minOf(d.values);
      const pts: Point[] = [];
      for (let k = 0; k < d.values.length; k++) {
        const x = cx0 + pad + (k / Math.max(1, d.values.length - 1)) * (cw - pad * 2);
        const y = cy0 + ch - pad - ((d.values[k] - minY) / (maxY - minY || 1)) * (ch - pad * 2 - 20);
        pts.push({ x: x, y: y });
      }
      ctx.beginPath();
      drawSmoothPath(ctx, pts);
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.stroke();
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(600, 11);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(d.label, cw - pad * 2, ctx.font), cx0 + pad, cy0 + 10);
      ctx.globalAlpha = 1;
    }
  }
}
