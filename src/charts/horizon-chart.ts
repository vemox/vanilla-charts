import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  clamp,
  maxOf,
  mixColor,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

export class HorizonChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Horizon Chart", "horizonchart", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 80 }, (_, i) => ({
      x: i + 1,
      y: Math.round(Math.sin(i / 9) * 40 + Math.sin(i / 3.5) * 14 + (Math.random() - 0.5) * 12),
    }));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y), color: item.y >= 0 ? PALETTE[0].a : this.theme.bad }];
  }

  override updateHover(): void {
    this.hoverIdx = pointAt(this.mx, 0, this.w, this.data.length);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const w = this.w,
      h = this.h - 24;
    const maxAbs = maxOf(data.map((d: Row) => Math.abs(d.y))) || 1;
    const bands = 3;
    const bandVal = maxAbs / bands;
    const steps = [0.35, 0.65, 1];
    const posColors = steps.map((t) => mixColor(this.theme.marker, PALETTE[0].a, t));
    const negColors = steps.map((t) => mixColor(this.theme.marker, this.theme.bad, t));
    for (let b = 0; b < bands; b++) {
      const lo = b * bandVal,
        hi = (b + 1) * bandVal;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < this.data.length; i++) {
        const x = (i / (this.data.length - 1)) * w;
        const y = data[i].y <= lo ? h : h - ((clamp(data[i].y, lo, hi) - lo) / bandVal) * h;
        if (!started) {
          ctx.moveTo(x, h);
          started = true;
        }
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = posColors[b];
      ctx.fill();
      ctx.beginPath();
      started = false;
      for (let j = 0; j < this.data.length; j++) {
        const x2 = (j / (this.data.length - 1)) * w;
        const negV = -data[j].y;
        const y2 = negV <= lo ? h : h - ((clamp(negV, lo, hi) - lo) / bandVal) * h;
        if (!started) {
          ctx.moveTo(x2, h);
          started = true;
        }
        ctx.lineTo(x2, y2);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = negColors[b];
      ctx.fill();
    }
    this.rule(0, h, w, h, this.theme.gridStrong);
    this.drawRowLabels(0, h, w);
    const cursor = this.cursor();
    if (cursor) {
      const x = (cursor.at / (data.length - 1)) * w;
      this.drawCursor(x, 0, h, cursor.alpha);
    }
  }
}
