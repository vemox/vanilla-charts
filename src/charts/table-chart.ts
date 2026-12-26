import {
  ChartBase,
  type ChartOptions,
  type TooltipRow,
  fillBox,
  fitRadius,
  maxOf,
  rgba,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Rows with an inline bar. Rows: `{ label, value }`. */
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
    const { shown, size } = this.fitRows(18);
    this.hoverIdx = slotAt(this.my, 0, shown * size, shown);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const { shown, size: rowH } = this.fitRows(18);
    this.drawMore(data.length - shown, 10);
    const maxV = maxOf(data.map((d: Row) => Math.abs(d.value))) || 1;
    for (let i = 0; i < shown; i++) {
      const d = data[i];
      const col = this.tone(d);
      const y = rowH * i;
      if (this.lit(i) > 0) {
        ctx.fillStyle = rgba(this.highlight, 0.4 * this.lit(i));
        fillBox(ctx, 0, y, this.w, rowH);
      }
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(500, 12);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(d.label, this.w * 0.32 - 18, ctx.font), 10, y + rowH / 2);
      const barX = this.w * 0.32,
        barW = this.w * 0.68 - 70;
      ctx.fillStyle = this.track;
      roundRect(ctx, barX, y + rowH / 2 - 4, barW, 8, fitRadius(barW, 8, 2));
      ctx.fill();
      const bw = (Math.abs(Number(d.value) || 0) / maxV) * barW;
      ctx.fillStyle = col.a;
      roundRect(ctx, barX, y + rowH / 2 - 4, bw, 8, fitRadius(bw, 8, 2));
      ctx.fill();
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 12);
      ctx.textAlign = "right";
      ctx.fillText(this.short(d.value), this.w - 10, y + rowH / 2);
      if (i < data.length - 1) {
        this.rule(0, y + rowH, this.w, y + rowH, this.theme.grid);
      }
    }
  }
}
