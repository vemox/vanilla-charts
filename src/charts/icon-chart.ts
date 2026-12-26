import { ChartBase, type ChartOptions, type TooltipRow, maxOf, slotAt } from "../core.ts";

type Row = Record<string, any>;

/** A value as the size of an icon. Rows: `{ label, value }`. */
export class IconChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Icon Chart", "iconchart", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    const cats = ["Product A", "Product B", "Product C", "Product D", "Product E"];
    for (let i = 0; i < cats.length; i++)
      this.data.push({ label: cats[i], value: Math.round(Math.random() * 80 + 20) });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const count = this.shown;
    const near = Math.abs(this.my - (this.h / 2 - 8)) < this.reach(this.w / count) + 36;
    this.hoverIdx = near ? slotAt(this.mx, 0, this.w, count) : -1;
  }

  private get shown(): number {
    const fits = Math.max(1, Math.floor(this.w / 42));
    return Math.min(this.data.length, fits);
  }

  /** Radius of the largest star. Area follows the value. */
  private reach(slot: number): number {
    return Math.max(3, Math.min(48, this.h * 0.24, slot / 2 - 4));
  }

  private drawStar(cx: any, cy: any, r: any, col: any) {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r : r * 0.45;
      const x = cx + Math.cos(ang) * rr,
        y = cy + Math.sin(ang) * rr;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const { shown } = this;
    const slot = this.w / Math.max(1, shown);
    this.drawMore(data.length - shown, 10);
    const maxV = maxOf(data.map((d: Row) => d.value)) || 1;
    for (let i = 0; i < shown; i++) {
      const d = data[i];
      const col = this.tone(d);
      const r = Math.max(3, Math.sqrt(Math.max(0, d.value) / maxV) * this.reach(slot));
      const cx = slot * i + slot / 2,
        cy = this.h / 2 - 20;
      ctx.globalAlpha = this.focus(i);
      this.drawStar(cx, cy, r, col.a);
      ctx.globalAlpha = 1;
      const below = cy + this.reach(slot) + 12;
      ctx.fillStyle = this.theme.muted;
      ctx.font = slot < 64 ? this.textFont(400, 10) : FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(d.label, slot - 6, ctx.font), cx, below + 18);
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 13);
      ctx.fillText(this.short(d.value), cx, below);
    }
  }
}
