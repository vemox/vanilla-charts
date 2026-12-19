import {
  ChartBase,
  PALETTE,
  rgba,
  drawSmoothPath,
  distToSegment,
  maxOf,
  minOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class SparkComboChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spark Combo", "sparkcombo", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.nameSeries(["Bars", "Line"], [6, 4]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 16; i++)
      this.data.push({
        x: i + 1,
        values: [Math.round(Math.random() * 60 + 20), Math.round(Math.random() * 40 + 40)],
      });
  }

  override addData(): void {
    this.data.push({
      x: this.nextX(),
      values: [Math.round(Math.random() * 60 + 20), Math.round(Math.random() * 40 + 40)],
    });
    if (this.data.length > 20) this.data.shift();
  }

  override shape(row: Row, index: number): Row {
    return {
      ...super.shape(row, index),
      bar: Math.max(0, Number(row.values?.[0]) || 0),
      line: Number(row.values?.[1]) || 0,
    };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: `${this.series[0]} ${this.fmt(item.bar)}`, color: PALETTE[6].a },
      { label: `${this.series[1]} ${this.fmt(item.line)}`, color: PALETTE[4].a },
    ];
  }

  override updateHover(): void {
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const w = this.w,
      h = this.h,
      slot = w / data.length,
      barW = slot * 0.55;
    const maxBar = maxOf(data.map((d: Row) => d.bar)) * 1.2 || 1;
    const i = Math.floor(this.mx / slot);
    if (i < 0 || i >= data.length) return;
    const bh = (data[i].bar / maxBar) * h * 0.6;
    const bx = i * slot + (slot - barW) / 2;
    const onBar = this.mx >= bx - 1 && this.mx <= bx + barW + 1 && this.my >= h - bh - 2 && this.my <= h + 2;
    const vals = data.map((d: Row) => d.line);
    const maxL = maxOf(vals),
      minL = minOf(vals);
    let best = 99,
      lineIdx = -1;
    for (let j = 0; j < data.length - 1; j++) {
      const x0 = j * slot + slot / 2,
        x1 = (j + 1) * slot + slot / 2;
      const y0 = 4 + h * 0.5 - ((data[j].line - minL) / (maxL - minL || 1)) * (h * 0.45);
      const y1 = 4 + h * 0.5 - ((data[j + 1].line - minL) / (maxL - minL || 1)) * (h * 0.45);
      const hit = distToSegment(this.mx, this.my, x0, y0, x1, y1);
      if (hit.dist < best) {
        best = hit.dist;
        lineIdx = hit.t < 0.5 ? j : j + 1;
      }
    }
    if (onBar) this.hoverIdx = i;
    else if (best <= 10) this.hoverIdx = lineIdx;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w,
      h = this.h;
    const maxBar = maxOf(data.map((d: Row) => d.bar)) * 1.2 || 1;
    const slot = w / this.data.length;
    const barW = slot * 0.55;
    for (let i = 0; i < this.data.length; i++) {
      const bh = (data[i].bar / maxBar) * h * 0.6;
      const hov = i === this.hoverIdx;
      ctx.fillStyle = hov ? PALETTE[6].a : rgba(PALETTE[6].a, 0.55);
      ctx.fillRect(i * slot + (slot - barW) / 2, h - bh, barW, bh);
    }
    const vals = data.map((d: Row) => d.line);
    const maxL = maxOf(vals),
      minL = minOf(vals);
    const pts = [];
    for (let j = 0; j < this.data.length; j++) {
      const x = j * slot + slot / 2;
      const y = 4 + h * 0.5 - ((data[j].line - minL) / (maxL - minL || 1)) * (h * 0.45);
      pts.push({ x: x, y: y });
    }
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = PALETTE[4].a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
  }
}
