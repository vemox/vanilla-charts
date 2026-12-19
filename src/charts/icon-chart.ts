import { ChartBase, rgba, maxOf, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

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
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length || !(this.w > 0)) return;
    const slot = this.w / data.length;
    const maxV = maxOf(data.map((d: Row) => d.value)) || 1;
    const i = Math.floor(this.mx / slot);
    for (let k = i - 1; k <= i + 1; k++) {
      if (k < 0 || k >= data.length) continue;
      const r = Math.max(3, Math.min(8 + (data[k].value / maxV) * 26, slot / 2 - 4));
      const cx = slot * k + slot / 2,
        cy = this.h / 2 - 8;
      if (Math.hypot(this.mx - cx, this.my - cy) < r + 3) {
        this.hoverIdx = k;
        return;
      }
    }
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
    const slot = this.w / this.data.length;
    const maxV = maxOf(data.map((d: Row) => d.value)) || 1;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const r = Math.max(3, Math.min(8 + (d.value / maxV) * 26, slot / 2 - 4));
      const cx = slot * i + slot / 2,
        cy = this.h / 2 - 8;
      this.drawStar(cx, cy, hov ? Math.min(r * 1.15, slot / 2 - 2) : r, hov ? col.a : rgba(col.a, 0.85));
      ctx.fillStyle = this.theme.muted;
      ctx.font = slot < 64 ? this.textFont(400, 10) : FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(d.label, slot - 6, ctx.font), cx, this.h - 30);
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(700, 11);
      ctx.fillText(this.short(d.value), cx, this.h - 16);
    }
  }
}
