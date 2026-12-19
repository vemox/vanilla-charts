import {
  ChartBase,
  clamp,
  rgba,
  roundRect,
  drawSmoothPath,
  maxOf,
  minOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class SmallMultiplesChart extends ChartBase<Row> {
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
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const cx0 = (i % cols) * cw,
        cy0 = Math.floor(i / cols) * ch;
      const pad = 10;
      ctx.strokeStyle = hov ? this.theme.gridStrong : this.theme.grid;
      ctx.lineWidth = 1;
      roundRect(ctx, cx0 + 4, cy0 + 4, cw - 8, ch - 8, 8);
      ctx.stroke();
      const maxY = maxOf(d.values),
        minY = minOf(d.values);
      const pts = [];
      for (let k = 0; k < d.values.length; k++) {
        const x = cx0 + pad + (k / Math.max(1, d.values.length - 1)) * (cw - pad * 2);
        const y = cy0 + ch - pad - ((d.values[k] - minY) / (maxY - minY || 1)) * (ch - pad * 2 - 14);
        pts.push({ x: x, y: y });
      }
      ctx.beginPath();
      drawSmoothPath(ctx, pts);
      ctx.strokeStyle = hov ? col.a : rgba(col.a, 0.75);
      ctx.lineWidth = this.lineWidth * (hov ? 1 : 0.7);
      ctx.stroke();
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(600, 10);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(d.label, cw - pad * 2, ctx.font), cx0 + pad, cy0 + 9);
    }
  }
}
