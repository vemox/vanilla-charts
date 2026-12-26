import { ChartBase, type ChartOptions, type TooltipRow, hair, measureText, snap } from "../core.ts";

type Row = Record<string, any>;

/** Layers that grow from the top to the base. Rows: `{ label, value }`. */
export class PyramidChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Pyramid Chart", "pyramidchart", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    const labels = ["Vision", "Strategy", "Tactics", "Operations"];
    this.data = [];
    for (let i = 0; i < labels.length; i++)
      this.data.push({ label: labels[i], value: Math.round((i + 1) * (20 + Math.random() * 10)) });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const top = 4,
      h = this.h - 8,
      rowH = h / data.length;
    const maxW = this.w * 0.75,
      cx = this.w / 2;
    let total = 0;
    for (let k = 0; k < data.length; k++) total += data[k].value;
    if (!(total > 0)) return;
    const i = Math.floor((this.my - top) / rowH);
    if (i < 0 || i >= data.length) return;
    let cum = 0;
    for (let j = 0; j < i; j++) cum += data[j].value;
    const t = (this.my - (top + rowH * i)) / rowH;
    const wTop = maxW * (cum / total);
    const wBot = maxW * ((cum + data[i].value) / total);
    const half = (wTop + (wBot - wTop) * t) / 2;
    if (Math.abs(this.mx - cx) <= half + 2) this.hoverIdx = i;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const top = 4,
      h = this.h - 8;
    const rowH = h / this.data.length;
    const maxW = this.w * 0.75;
    const cx = this.w / 2;
    const total = data.reduce((a, b) => a + b.value, 0) || 1;
    const step = this.labelStep(rowH - 1);
    let cum = 0;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];

      const col = this.tone(d);
      const y0 = snap(top + rowH * i),
        y1 = snap(top + rowH * (i + 1)) - (i < data.length - 1 ? hair(2) : 0);
      const wTop = maxW * (cum / total);
      cum += d.value;
      const wBot = maxW * (cum / total);
      ctx.beginPath();
      ctx.moveTo(cx - wTop / 2, y0);
      ctx.lineTo(cx + wTop / 2, y0);
      ctx.lineTo(cx + wBot / 2, y1);
      ctx.lineTo(cx - wBot / 2, y1);
      ctx.closePath();
      ctx.globalAlpha = this.focus(i);
      ctx.fillStyle = col.a;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (i % step !== 0) continue;
      const font = this.textFont(600, 11.5);
      const width = measureText(ctx, font, d.label);
      // Text has to fit the upper, narrower part of its slice. Otherwise it goes beside it.
      const room = wTop + (wBot - wTop) * 0.3;
      const inside = step === 1 && width + 12 < room;
      ctx.font = font;
      ctx.fillStyle = inside ? this.textOn(col.a) : this.theme.fg;
      ctx.textAlign = inside ? "center" : "left";
      ctx.textBaseline = "middle";
      const y = (y0 + y1) / 2 + 0.5;
      const x = cx + (wTop + wBot) / 4 + 12;
      ctx.fillText(inside ? d.label : this.cut(d.label, this.w - x - 4, font), inside ? cx : x, y);
    }
  }
}
