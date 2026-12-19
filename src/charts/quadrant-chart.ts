import { ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class QuadrantChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Quadrant Chart", "quadrant", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 18; i++)
      this.data.push({
        x: Math.random() * 100,
        y: Math.random() * 100,
        label: "Item " + (i + 1),
      });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `X ${this.fmt(item.x)}, Y ${this.fmt(item.y)}`, color: this.tone(item).a }];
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
      if (d < 10 && d < bestD) {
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
    this.drawXAxis(PAD.left, PAD.top + h, w, ax);
    ctx.strokeStyle = this.theme.hairline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(PAD.left + w / 2, PAD.top);
    ctx.lineTo(PAD.left + w / 2, PAD.top + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(PAD.left, PAD.top + h / 2);
    ctx.lineTo(PAD.left + w, PAD.top + h / 2);
    ctx.stroke();
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const x = PAD.left + ax.at(d.x) * w,
        y = PAD.top + h - ay.at(d.y) * h;
      ctx.beginPath();
      ctx.arc(x, y, hov ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col.a, hov ? 0.95 : 0.75);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = col.a;
      ctx.stroke();
    }
  }
}
