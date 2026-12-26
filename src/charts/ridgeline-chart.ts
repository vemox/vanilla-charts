import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type Point,
  type TooltipRow,
  densityOf,
  drawSmoothPath,
  finiteRange,
  maxOf,
  quartiles,
} from "../core.ts";

type Row = Record<string, any>;

/** Overlapping distributions, one ridge per group. Rows: `{ label, values }`. */
export class RidgelineChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Ridgeline Plot", "ridgeline", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => {
      const center = 25 + Math.random() * 50;
      return {
        label,
        values: Array.from({ length: 60 }, () =>
          Math.round(center + (Math.random() + Math.random() + Math.random() - 1.5) * 34),
        ),
      };
    });
  }

  /** Raw `values` become a density on an x axis shared by all rows. A `curve` is drawn as it is. */
  protected override rows(): Row[] {
    const rows = super.rows();
    return this.derived(rows, `${this.options.xDomain}`, () => {
      const { lo, hi } = this.range(rows);
      return rows.map((row) => {
        const curve = row.curve ?? densityOf(row.values ?? [], 48, lo, hi)?.curve ?? [];
        const peak = maxOf(curve) || 1;
        return { ...row, curve: curve.map((v: number) => v / peak) };
      });
    });
  }

  private range(rows: Row[]): { lo: number; hi: number } {
    const domain = this.options.xDomain;
    if (domain) return { lo: domain[0], hi: domain[1] };
    const { lo, hi } = finiteRange(rows.flatMap((row) => row.values ?? []));
    const room = (hi - lo) * 0.12 || 1;
    return { lo: lo >= 0 ? Math.max(0, lo - room) : lo - room, hi: hi + room };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: item.values
          ? `Median ${this.fmt(quartiles(item.values)?.median)}, ${item.values.length} values`
          : "Density",
        color: this.tone(item).a,
      },
    ];
  }

  override updateHover(): void {
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const left = this.gutter(24);
    const w = this.w - left - 12,
      h = this.h - 44,
      rowH = h / (data.length + 0.5),
      overlap = rowH * 1.5;
    if (!(w > 0)) return;
    for (let i = data.length - 1; i >= 0; i--) {
      const curve = data[i].curve || [];
      if (curve.length < 2) continue;
      const k = ((this.mx - left) / w) * (curve.length - 1);
      if (k < 0 || k > curve.length - 1) continue;
      const k0 = Math.floor(k),
        k1 = Math.min(curve.length - 1, k0 + 1);
      const v = curve[k0] + (curve[k1] - curve[k0]) * (k - k0);
      const baseY = 14 + rowH * (i + 1.5);
      const y = baseY - v * overlap;
      if (this.my >= y - 6 && this.my <= baseY + 2) {
        this.hoverIdx = i;
        return;
      }
    }
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const left = this.gutter(24);
    const w = this.w - left - 12;
    const h = this.h - 44;
    const rowH = h / (this.data.length + 0.5);
    const overlap = rowH * 1.5;
    const step = this.labelStep(rowH);
    if (data[0].values) {
      const { lo, hi } = this.range(data);
      this.drawRoundX(left, 14 + h, w, lo, hi);
    }
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      if (d.curve.length < 2) continue;
      const col = this.tone(d);
      const baseY = 14 + rowH * (i + 1.5);
      const pts: Point[] = [];
      for (let k = 0; k < d.curve.length; k++) {
        const x = left + (k / (d.curve.length - 1)) * w;
        const y = baseY - d.curve[k] * overlap;
        pts.push({ x: x, y: y });
      }
      ctx.beginPath();
      drawSmoothPath(ctx, pts);
      ctx.lineTo(pts[pts.length - 1].x, baseY);
      ctx.lineTo(pts[0].x, baseY);
      ctx.closePath();
      // Opaque: a ridge hides what lies behind it, so the shapes stay readable.
      ctx.fillStyle = this.theme.marker;
      ctx.fill();
      ctx.fillStyle = this.wash(col.a, this.tint(i, 0.55, 0.8, 0.2));
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.beginPath();
      drawSmoothPath(ctx, pts);
      ctx.stroke();
      this.rule(left, baseY, left + w, baseY, this.theme.gridStrong);
      if (i % step !== 0) continue;
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(d.label, left - 16), left - 10, baseY - 5);
    }
  }
}
