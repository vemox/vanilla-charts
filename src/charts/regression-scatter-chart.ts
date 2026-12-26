import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  REACH,
  type TooltipRow,
  clamp,
  sumOf,
  NONE,
} from "../core.ts";

type Row = Record<string, any>;

/** Points with their fitted line. Rows: `{ x, y }`. */
export class RegressionScatterChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Regression Plot", "regressionplot", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    const slope = 0.6 + Math.random() * 0.4;
    this.data = Array.from({ length: 40 }, () => {
      const x = Math.random() * 100;
      return { x, y: clamp(12 + slope * x + (Math.random() - 0.5) * 25, 0, 100) };
    });
  }

  /** Least squares over the rows with a finite `x` and `y`. */
  private fit(): { a: number; b: number; r2: number } | null {
    const rows = this.rows().filter((row) => Number.isFinite(row.x) && Number.isFinite(row.y));
    const n = rows.length;
    if (n < 2) return null;
    const mx = sumOf(rows.map((row) => row.x)) / n;
    const my = sumOf(rows.map((row) => row.y)) / n;
    const sxx = sumOf(rows.map((row) => (row.x - mx) ** 2));
    const syy = sumOf(rows.map((row) => (row.y - my) ** 2));
    const sxy = sumOf(rows.map((row) => (row.x - mx) * (row.y - my)));
    if (!(sxx > 0)) return null;
    const b = sxy / sxx;
    return { a: my - b * mx, b, r2: syy > 0 ? sxy ** 2 / (sxx * syy) : 1 };
  }

  override tooltipTitle(item: Row): string {
    return item._raw.label ?? `X ${this.fmt(item.x)}, Y ${this.fmt(item.y)}`;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const fit = this.fit();
    if (!fit) return [];
    return [{ label: `${this.fmt(item.y - fit.a - fit.b * item.x)} from the line`, color: PALETTE[6].a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const ax = this.xScale(),
      ay = this.yScale();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + ax.at(data[i].x) * w,
        y = PAD.top + h - ay.at(data[i].y) * h;
      const d = Math.hypot(this.mx - x, this.my - y);
      if (d < REACH && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const ax = this.xScale(),
      ay = this.yScale();
    this.drawYAxis(PAD.left, PAD.top, w, h, ay);
    const col = PALETTE[6];
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const x = PAD.left + ax.at(d.x) * w,
        y = PAD.top + h - ay.at(d.y) * h;
      ctx.globalAlpha = this.focus(i);
      this.dot(x, y, 4, col.a, 1);
      ctx.globalAlpha = 1;
    }
    const fit = this.fit();
    if (fit) {
      ctx.save();
      this.clipPlot(PAD.left, PAD.top, w, h);
      ctx.strokeStyle = PALETTE[4].a;
      ctx.lineWidth = this.lineWidth;
      ctx.beginPath();
      ctx.moveTo(PAD.left, PAD.top + h - ay.at(fit.a + fit.b * ax.lo) * h);
      ctx.lineTo(PAD.left + w, PAD.top + h - ay.at(fit.a + fit.b * ax.hi) * h);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.font;
      ctx.textAlign = "right";
      ctx.textBaseline = "alphabetic";
      const text = `R² = ${fit.r2.toFixed(2)}`;
      const y = PAD.top + h - 10;
      ctx.lineWidth = this.css.haloWidth || NONE;
      ctx.strokeStyle = this.theme.marker;
      ctx.strokeText(text, PAD.left + w - 4, y);
      ctx.fillText(text, PAD.left + w - 4, y);
    }
    this.drawXAxis(PAD.left, PAD.top + h, w, ax);
  }
}
