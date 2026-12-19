import {
  ChartBase,
  PALETTE,
  clamp,
  rgba,
  hitEvenFill,
  maxOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class HorizonChart extends ChartBase<Row> {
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
    const data = this.rows();
    if (data.length < 2) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w,
      h = this.h;
    const maxAbs = maxOf(data.map((d: Row) => Math.abs(d.y))) || 1;
    const bandVal = maxAbs / 3;
    this.hoverIdx = hitEvenFill(
      this.mx,
      this.my,
      data.length,
      0,
      w,
      (i: number) => {
        const y = data[i].y;
        let top = h;
        for (let b = 0; b < 3; b++) {
          const lo = b * bandVal,
            hi = (b + 1) * bandVal;
          const pos = y <= lo ? h : h - ((clamp(y, lo, hi) - lo) / bandVal) * h;
          const negV = -y;
          const neg = negV <= lo ? h : h - ((clamp(negV, lo, hi) - lo) / bandVal) * h;
          top = Math.min(top, pos, neg);
        }
        return top;
      },
      h,
      4,
    );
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
      h = this.h;
    const maxAbs = maxOf(data.map((d: Row) => Math.abs(d.y))) || 1;
    const bands = 3;
    const bandVal = maxAbs / bands;
    const posColors = [rgba(PALETTE[0].a, 0.35), rgba(PALETTE[0].a, 0.6), rgba(PALETTE[0].a, 0.9)];
    const negColors = [rgba(this.theme.bad, 0.35), rgba(this.theme.bad, 0.6), rgba(this.theme.bad, 0.9)];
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
    if (this.hoverIdx >= 0) {
      const hx = (this.hoverIdx / (this.data.length - 1)) * w;
      ctx.strokeStyle = this.theme.hairline;
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, h);
      ctx.stroke();
    }
  }
}
