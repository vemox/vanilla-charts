import { ChartBase, mixColor, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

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
    const top = 10,
      h = this.h - 20,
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
    const top = 10,
      h = this.h - 20;
    const rowH = h / this.data.length;
    const maxW = this.w * 0.75;
    const cx = this.w / 2;
    const total = data.reduce((a, b) => a + b.value, 0) || 1;
    let cum = 0;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const y0 = top + rowH * i - (i === 0 ? 0 : 0.75),
        y1 = top + rowH * (i + 1);
      const wTop = maxW * (cum / total);
      cum += d.value;
      const wBot = maxW * (cum / total);
      const grad = ctx.createLinearGradient(0, y0, 0, y1);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      ctx.beginPath();
      ctx.moveTo(cx - wTop / 2, y0);
      ctx.lineTo(cx + wTop / 2, y0);
      ctx.lineTo(cx + wBot / 2, y1);
      ctx.lineTo(cx - wBot / 2, y1);
      ctx.closePath();
      ctx.globalAlpha = hov ? 1 : 0.9;
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.font = this.textFont(600, 11);
      ctx.fillStyle =
        ctx.measureText(d.label).width + 8 < (wTop + wBot) / 2
          ? this.textOn(mixColor(col.a, col.b, 0.5))
          : this.theme.fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(d.label, cx, (y0 + y1) / 2);
    }
  }
}
