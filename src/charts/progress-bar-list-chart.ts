import { ChartBase, clamp, rgba, roundRect, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class ProgressBarListChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Progress Bars", "progressbars", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [];
    const labels = ["Storage", "Bandwidth", "API calls", "Seats"];
    for (let i = 0; i < labels.length; i++)
      this.data.push({ label: labels[i], value: Math.round(Math.random() * 80 + 10) });
  }

  override addData(): void {
    const data = this.data;

    for (let i = 0; i < this.data.length; i++)
      data[i].value = clamp(data[i].value + (Math.random() - 0.5) * 10, 4, 99);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `${this.fmt(item.value)} of ${this.fmt(this.full)}`, color: this.tone(item).a }];
  }

  override updateHover(): void {
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length || !(this.h > 0)) return;
    const rowH = this.h / data.length;
    const i = Math.floor(this.my / rowH);
    if (i < 0 || i >= data.length) return;
    const y = rowH * i + rowH / 2;
    if (Math.abs(this.my - y) > 6) return;
    if (this.mx >= 0 && this.mx <= this.w - 36) this.hoverIdx = i;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const rowH = this.h / this.data.length;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const y = rowH * i + rowH / 2;
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(600, 10);
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(d.label, 2, y - 3);
      ctx.fillStyle = this.track;
      roundRect(ctx, 2, y, this.w - 40, 5, 2.5);
      ctx.fill();
      const bw = clamp(d.value / this.full, 0, 1) * (this.w - 40);
      const grad = ctx.createLinearGradient(2, 0, 2 + bw, 0);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      ctx.fillStyle = hov ? grad : rgba(col.a, 0.8);
      roundRect(ctx, 2, y, bw, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(600, 10);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(this.percent(d.value), this.w - 4, y + 2);
    }
  }
}
