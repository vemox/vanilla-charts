import { ChartBase, PALETTE, clamp, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class SpiralPlotChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spiral Plot", "spiral", { streamable: false, showStats: false, ...options });
    this.nameSeries([], [7]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    let v = 50;
    for (let i = 0; i < 52; i++) {
      v = clamp(v + (Math.random() - 0.5) * 20, 10, 100);
      this.data.push({ x: i + 1, y: v });
    }
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y), color: PALETTE[7].a }];
  }

  override updateHover(): void {
    const data = this.rows();

    const cx = this.w / 2,
      cy = this.h / 2;
    const maxR = Math.max(12, Math.min(this.w, this.h) / 2 - 14);
    const n = this.data.length;
    const turns = 3;
    const axis = this.yScale();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const t = i / Math.max(1, n - 1);
      const ang = t * turns * Math.PI * 2;
      const rBase = 6 + t * (maxR - 6);
      const r = rBase * (0.3 + 0.7 * axis.inside(data[i].y));
      const x = cx + Math.cos(ang) * r,
        y = cy + Math.sin(ang) * r;
      const d = Math.hypot(this.mx - x, this.my - y);
      if (d < 7 && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const cx = this.w / 2,
      cy = this.h / 2;
    const maxR = Math.max(12, Math.min(this.w, this.h) / 2 - 14);
    const n = this.data.length;
    const turns = 3;
    const col = PALETTE[7];
    const axis = this.yScale();
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const ang = t * turns * Math.PI * 2;
      const rBase = 6 + t * (maxR - 6);
      const r = rBase * (0.3 + 0.7 * axis.inside(data[i].y));
      pts.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
    }
    ctx.beginPath();
    for (let p = 0; p < pts.length; p++) {
      p === 0 ? ctx.moveTo(pts[p].x, pts[p].y) : ctx.lineTo(pts[p].x, pts[p].y);
    }
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth * 0.9;
    ctx.stroke();
    for (let q = 0; q < pts.length; q++) {
      const hov = q === this.hoverIdx;
      if (!hov) {
        ctx.beginPath();
        ctx.arc(pts[q].x, pts[q].y, 1.5 + 2.5 * axis.inside(data[q].y), 0, Math.PI * 2);
        ctx.fillStyle = col.a;
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pts[q].x, pts[q].y, 6, 0, Math.PI * 2);
        ctx.fillStyle = this.theme.bg;
        ctx.fill();
        ctx.strokeStyle = col.a;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }
}
