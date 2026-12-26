import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  REACH,
  type TooltipRow,
  clamp,
} from "../core.ts";

type Row = Record<string, any>;

/** Two values that move together over time. Rows: `{ label, x, y }`. */
export class ConnectedScatterChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Connected Scatter", "connscatter", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    let x = 20,
      y = 20;
    for (let i = 0; i < 12; i++) {
      x = clamp(x + (Math.random() - 0.3) * 18, 2, 98);
      y = clamp(y + (Math.random() - 0.4) * 18, 2, 98);
      this.data.push({ label: `Step ${i + 1}`, x, y });
    }
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `X ${this.fmt(item.x)}, Y ${this.fmt(item.y)}`, color: PALETTE[0].a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const ax = this.xScale(),
      ay = this.yScale();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + ax.at(data[i].x) * w,
        y = PAD.top + h - ay.at(data[i].y) * h;
      const d = Math.hypot(this.mx - x, this.my - y);
      if (d < REACH && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const ax = this.xScale(),
      ay = this.yScale();
    this.drawYAxis(PAD.left, PAD.top, w, h, ay);
    const col = PALETTE[0];
    const pts = data.map((d: Row) => ({ x: PAD.left + ax.at(d.x) * w, y: PAD.top + h - ay.at(d.y) * h }));
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      i === 0 ? ctx.moveTo(pts[i].x, pts[i].y) : ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    for (let j = 0; j < pts.length; j++) {
      ctx.globalAlpha = this.focus(j);
      this.dot(pts[j].x, pts[j].y, 4.5, j === pts.length - 1 ? PALETTE[4].a : col.a);
      ctx.globalAlpha = 1;
    }
    this.drawXAxis(PAD.left, PAD.top + h, w, ax);
  }
}
