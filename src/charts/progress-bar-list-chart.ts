import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  clamp,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Several percentages in a list. Rows: `{ label, value }`. */
export class ProgressBarListChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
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
    const { shown, size } = this.fitRows(24);
    this.hoverIdx = slotAt(this.my, 0, shown * size, shown);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const { shown, size: rowH } = this.fitRows(24);
    this.drawMore(data.length - shown, 2);
    for (let i = 0; i < shown; i++) {
      const d = data[i];
      const col = this.tone(d);
      const y = rowH * i + rowH / 2;
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(500, 11.5);
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(this.cut(d.label, this.w - 60), 2, y - 1);
      ctx.fillStyle = this.track;
      roundRect(ctx, 2, y + 2, this.w - 56, 8, 4);
      ctx.fill();
      const bw = clamp(d.value / this.full, 0, 1) * (this.w - 56);
      ctx.globalAlpha = this.focus(i);
      ctx.fillStyle = col.a;
      roundRect(ctx, 2, y + 2, bw, 8, Math.min(4, bw / 2));
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 12);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(this.percent(d.value), this.w - 4, y + 6.5);
    }
  }
}
