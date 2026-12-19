import {
  ChartBase,
  PALETTE,
  niceMax,
  roundRect,
  bandLayout,
  fitRadius,
  hitColumn,
  maxOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class DivergingBarChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Diverging Bar Chart", "divergingbar", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.labelMode = "slot";
    this.nameSeries(["Negative", "Positive"], [3, 2]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    const cats = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
    for (let i = 0; i < cats.length; i++)
      this.data.push({ label: cats[i], value: (Math.random() - 0.5) * 100 });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: (item.value > 0 ? "+" : "") + this.fmt(item.value),
        color: item.value >= 0 ? PALETTE[2].a : PALETTE[3].a,
      },
    ];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    if (data.length === 0) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const maxAbs = niceMax(maxOf(data.map((d: Row) => Math.abs(d.value))) * 1.2);
    const midY = PAD.top + h / 2;
    this.hoverIdx = hitColumn(
      this.mx,
      this.my,
      PAD.left,
      midY,
      w,
      data.length,
      (i: number) => {
        const bh = (Math.abs(data[i].value) / maxAbs) * (h / 2);
        return data[i].value >= 0 ? midY - bh : midY + bh;
      },
      0.66,
    );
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
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const maxAbs = niceMax(maxOf(data.map((d: Row) => Math.abs(d.value))) * 1.2);
    const midY = PAD.top + h / 2;
    this.drawGrid(PAD.left, PAD.top, w, h, 4);
    this.drawYLabels(PAD.left, PAD.top, h, maxAbs, 4, "", "", -maxAbs);
    const band = bandLayout(w, this.data.length, 0.66);
    const barW = band.size;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = d.value >= 0 ? PALETTE[2] : PALETTE[3];
      const bh = (Math.abs(d.value) / maxAbs) * (h / 2);
      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2;
      const by = d.value >= 0 ? midY - bh : midY;
      if (!(bh > 0.5)) continue;
      const grad = ctx.createLinearGradient(0, by, 0, by + bh);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      ctx.globalAlpha = hov ? 1 : 0.9;
      roundRect(ctx, bx, by, barW, bh, fitRadius(barW, bh, this.barRadius));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = this.theme.hairline;
    ctx.beginPath();
    ctx.moveTo(PAD.left, midY);
    ctx.lineTo(PAD.left + w, midY);
    ctx.stroke();
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
