import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  bandLayout,
  barCorners,
  roundRect,
  slotAt,
  sumOf,
} from "../core.ts";

type Row = Record<string, any>;

/** Causes by size with the cumulative share. Rows: `{ label, value }`. */
export class ParetoChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Pareto Chart", "paretochart", { streamable: false, showStats: false, ...options });
    this.labelMode = "slot";
    this.nameSeries(["Value", "Running share"], [0, 4]);
    // Room for the percent axis.
    if (options?.padding?.right == null) this.pad.right = 44;
    this.start();
  }

  override initData(): void {
    this.data = ["Scratch", "Dent", "Wrong part", "Missing screw", "Color", "Other"].map((label) => ({
      label,
      value: Math.round(Math.random() ** 2 * 80 + 6),
    }));
  }

  /** Largest first, with the running share of the total. */
  protected override rows(): Row[] {
    const size = (row: Row) => Number(row.value) || 0;
    const sorted = [...super.rows()].sort((a, b) => size(b) - size(a));
    const total = sumOf(sorted.map(size)) || 1;
    let sum = 0;
    return sorted.map((row) => ({ ...row, cumPct: ((sum += size(row)) / total) * 100 }));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.unhidden([
      { label: this.fmt(item.value), color: PALETTE[0].a },
      { label: Math.round(item.cumPct) + "% so far", color: PALETTE[4].a },
    ]);
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    this.hoverIdx = slotAt(this.mx, left, this.w - left - right, this.data.length);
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
    const axis = this.valueScale(data.map((d: Row) => d.value));
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const band = bandLayout(w, this.data.length, 0.7);
    const barW = band.size;
    const barColor = this.pale(PALETTE[0].a, 0);
    for (let i = 0; i < this.data.length; i++) {
      const bh = axis.at(data[i].value) * h;
      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2,
        by = PAD.top + h - bh;
      if (!Number.isFinite(bh) || this.strength(0) === 0) continue;

      ctx.globalAlpha = this.focus(i);
      roundRect(ctx, bx, by, barW, bh, barCorners(barW, bh, this.barRadius, "up"));
      ctx.fillStyle = barColor;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const lineColor = this.pale(PALETTE[4].a, 1);
    const pts: Point[] = [];
    for (let j = 0; j < this.data.length; j++) {
      const x = PAD.left + j * band.slot + band.slot / 2;
      const y = PAD.top + h - (data[j].cumPct / 100) * h;
      pts.push({ x: x, y: y });
    }
    ctx.beginPath();
    for (let k = 0; k < pts.length; k++) {
      k === 0 ? ctx.moveTo(pts[k].x, pts[k].y) : ctx.lineTo(pts[k].x, pts[k].y);
    }
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = this.lineWidth;
    if (this.strength(1) > 0) {
      ctx.stroke();
      pts.forEach((point, i) => {
        this.dot(point.x, point.y, this.swell(i), lineColor);
      });
    }
    const y80 = PAD.top + h - (80 / 100) * h;
    this.reference(PAD.left, y80, PAD.left + w, y80, this.theme.muted);
    // The line has its own scale: the running share, on the right.
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const share of [0, 20, 40, 60, 80, 100]) {
      ctx.fillText(`${share}%`, PAD.left + w + 8, PAD.top + h - (share / 100) * h);
    }
    this.drawXLabels(
      PAD.left,
      PAD.top + h,
      w,
      data.map((d) => d.label),
      "slot",
    );
  }
}
