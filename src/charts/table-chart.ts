import {
  ChartBase,
  clamp,
  rgba,
  roundRect,
  fitRadius,
  maxOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class TableChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Table Chart", "tablechart", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    const names = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta"];
    for (let i = 0; i < names.length; i++)
      this.data.push({ label: names[i], value: Math.round(Math.random() * 900 + 100) });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const rowH = this.h / this.data.length;
    this.hoverIdx = clamp(Math.floor(this.my / rowH), 0, this.data.length - 1);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const rowH = this.h / this.data.length;
    const maxV = maxOf(data.map((d: Row) => Math.abs(d.value))) || 1;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const y = rowH * i;
      if (hov) {
        ctx.fillStyle = rgba(this.highlight, 0.4);
        ctx.fillRect(0, y, this.w, rowH);
      }
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 12);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(d.label, this.w * 0.4 - 18, ctx.font), 10, y + rowH / 2);
      const barX = this.w * 0.4,
        barW = this.w * 0.35;
      ctx.fillStyle = this.track;
      roundRect(ctx, barX, y + rowH / 2 - 4, barW, 8, fitRadius(barW, 8, 2));
      ctx.fill();
      const bw = (Math.abs(Number(d.value) || 0) / maxV) * barW;
      ctx.fillStyle = col.a;
      roundRect(ctx, barX, y + rowH / 2 - 4, bw, 8, fitRadius(bw, 8, 2));
      ctx.fill();
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(600, 11);
      ctx.textAlign = "right";
      ctx.fillText(this.short(d.value), this.w - 10, y + rowH / 2);
      if (i < this.data.length - 1) {
        ctx.strokeStyle = this.theme.grid;
        ctx.beginPath();
        ctx.moveTo(0, y + rowH);
        ctx.lineTo(this.w, y + rowH);
        ctx.stroke();
      }
    }
  }
}
