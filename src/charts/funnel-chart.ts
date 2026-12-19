import { maxOf, ChartBase, mixColor, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class FunnelChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Funnel Chart", "funnel", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    const labels = ["Visitors", "Signups", "Trials", "Purchases", "Renewals"];
    let v = 1000;
    this.data = [];
    for (let i = 0; i < labels.length; i++) {
      this.data.push({ label: labels[i], value: Math.round(v) });
      v *= 0.4 + Math.random() * 0.35;
    }
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const data = this.rows();
    return [
      {
        label: `${this.fmt(item.value)} — ${Math.round((item.value / data[0].value) * 100)}%`,
        color: this.tone(item).a,
      },
    ];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length || !(data[0].value > 0)) return;
    const top = PAD.top,
      h = this.h - top - 20,
      rowH = h / data.length;
    const maxW = this.w * 0.7,
      cx = this.w / 2,
      maxV = maxOf(data.map((d) => d.value));
    const i = Math.floor((this.my - top) / rowH);
    if (i < 0 || i >= data.length) return;
    const y0 = top + rowH * i,
      t = (this.my - y0) / rowH;
    const wTop = ((i === 0 ? maxV : data[i - 1].value) / maxV) * maxW;
    const wBot = (data[i].value / maxV) * maxW;
    const half = (wTop + (wBot - wTop) * t) / 2;
    if (Math.abs(this.mx - cx) <= half + 2) this.hoverIdx = i;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const top = PAD.top,
      h = this.h - top - 20;
    const rowH = h / this.data.length;
    const maxW = this.w * 0.7;
    const cx = this.w / 2;
    const maxV = maxOf(data.map((d) => d.value)) || 1;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const wTop = ((i === 0 ? maxV : data[i - 1].value) / maxV) * maxW;
      const wBot = (d.value / maxV) * maxW;
      const y0 = top + rowH * i - (i === 0 ? 0 : 0.75),
        y1 = top + rowH * (i + 1);
      const col = this.tone(d);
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
        ctx.measureText(d.label + " · " + this.short(d.value)).width + 8 < (wTop + wBot) / 2
          ? this.textOn(mixColor(col.a, col.b, 0.5))
          : this.theme.fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(d.label + " · " + this.short(d.value), cx, (y0 + y1) / 2);
    }
  }
}
