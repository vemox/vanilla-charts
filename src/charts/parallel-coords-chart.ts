import {
  finiteRange,
  type Scale,
  niceScale,
  fixedScale,
  ChartBase,
  rgba,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class ParallelCoordsChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Parallel Coordinates", "parallel", { streamable: false, showStats: false, ...options });

    this.start();
  }

  override initData(): void {
    this.sampleNames = ["Speed", "Power", "Price", "Comfort", "Range"];
    const tops = [240, 400, 60_000, 10, 700];
    this.data = Array.from({ length: 7 }, (_, i) => ({
      label: "Model " + (i + 1),
      values: tops.map((top) => +(top * (0.3 + Math.random() * 0.7)).toPrecision(2)),
    }));
  }

  get axes(): string[] {
    return this.positions();
  }

  /** One scale per axis, unless `yDomain` sets one for all. */
  private scales(): Scale[] {
    const domain = this.options.yDomain;
    const rows = this.rows();
    return this.axes.map((_, i) => {
      if (domain) return fixedScale(domain[0], domain[1]);
      const { lo, hi } = finiteRange(rows.map((row) => row.values?.[i]));
      return niceScale(lo, hi);
    });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const rows = [];
    const axes = this.axes;
    for (let i = 0; i < axes.length; i++)
      rows.push({ label: axes[i] + ": " + this.fmt(item.values[i]), color: this.tone(item).a });
    return rows;
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const scales = this.scales();
    const n = scales.length;
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      for (let j = 0; j < n - 1; j++) {
        const x1 = PAD.left + (j / (n - 1)) * w,
          x2 = PAD.left + ((j + 1) / (n - 1)) * w;
        const y1 = PAD.top + h - scales[j].at(data[i].values[j]) * h,
          y2 = PAD.top + h - scales[j + 1].at(data[i].values[j + 1]) * h;
        if (this.mx < x1 || this.mx > x2) continue;
        const t = (this.mx - x1) / (x2 - x1);
        const y = y1 + (y2 - y1) * t;
        const d = Math.abs(this.my - y);
        if (d < 8 && d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axes = this.axes;
    const scales = this.scales();
    const n = axes.length;
    if (n < 2) return this.drawEmpty("Need at least two axes");
    for (let j = 0; j < n; j++) {
      const x = PAD.left + (j / (n - 1)) * w;
      ctx.strokeStyle = this.theme.gridStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, PAD.top);
      ctx.lineTo(x, PAD.top + h);
      ctx.stroke();
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.textAlign = j === 0 ? "left" : j === n - 1 ? "right" : "center";
      ctx.fillText(
        this.cut(axes[j], w / (n - 1) - 8),
        j === 0 ? x - 8 : j === n - 1 ? x + 8 : x,
        PAD.top + h + 8,
      );
      ctx.fillText(this.short(scales[j].hi), j === 0 ? x - 8 : j === n - 1 ? x + 8 : x, PAD.top - 18);
    }
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      ctx.strokeStyle = hov ? col.a : rgba(col.a, 0.45);
      ctx.lineWidth = this.lineWidth * (hov ? 1.2 : 0.65);
      ctx.beginPath();
      for (let j2 = 0; j2 < n; j2++) {
        const x2 = PAD.left + (j2 / (n - 1)) * w,
          y2 = PAD.top + h - scales[j2].at(d.values[j2]) * h;
        j2 === 0 ? ctx.moveTo(x2, y2) : ctx.lineTo(x2, y2);
      }
      ctx.stroke();
    }
  }
}
