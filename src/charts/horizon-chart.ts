import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  clamp,
  fillArea,
  maxOf,
  mixColor,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

/** A tall series folded into a thin band. Rows: `{ x, y }`. */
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
      const layer = (sign: number, color: string) => {
        const points = data.map((d: Row, i) => {
          const v = sign * d.y;
          return {
            x: (i / (data.length - 1)) * w,
            y: v <= lo ? h : h - ((clamp(v, lo, hi) - lo) / bandVal) * h,
          };
        });
        fillArea(ctx, points, h, color);
      };
      layer(1, posColors[b]);
      layer(-1, negColors[b]);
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
