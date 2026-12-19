import { type Scale, ChartBase, PALETTE, clamp, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class PolarLineChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Polar Line Chart", "polarline", { streamable: false, showStats: false, ...options });
    this.nameSeries([], [0]);
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 24 }, (_, hour) => {
      const base = 50 + Math.sin(((hour - 8) / 24) * Math.PI * 2) * 35;
      return { label: `${hour}h`, value: Math.round(clamp(base + Math.random() * 15, 5, 100)) };
    });
  }

  private axis(): Scale {
    return this.valueScale(this.rows().map((row) => row.value));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: PALETTE[0].a }];
  }

  override updateHover(): void {
    const data = this.rows();

    const n = this.data.length;
    if (n < 1) {
      this.hoverIdx = -1;
      return;
    }
    const cx = this.w / 2,
      cy = this.h / 2;
    let ang = Math.atan2(this.my - cy, this.mx - cx);
    if (ang < -Math.PI / 2) ang += Math.PI * 2;
    const idx = Math.round((ang + Math.PI / 2) / ((Math.PI * 2) / n)) % n;
    const rMax = Math.max(12, Math.min(this.w, this.h) / 2 - 24);
    const pang = -Math.PI / 2 + idx * ((Math.PI * 2) / n);
    const r = this.axis().at(data[idx].value) * rMax;
    const px = cx + Math.cos(pang) * r,
      py = cy + Math.sin(pang) * r;
    this.hoverIdx = Math.hypot(this.mx - px, this.my - py) < 16 ? idx : -1;
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const cx = this.w / 2,
      cy = this.h / 2;
    const n = this.data.length;
    if (n < 1) {
      this.drawEmpty();
      return;
    }
    const rMax = Math.max(12, Math.min(this.w, this.h) / 2 - 24);
    ctx.strokeStyle = this.theme.grid;
    for (let ring = 1; ring <= 4; ring++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (rMax * ring) / 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    const col = PALETTE[0];
    const pts = [];
    const axis = this.axis();
    for (let i = 0; i <= n; i++) {
      const idx = i % n;
      const ang = -Math.PI / 2 + idx * ((Math.PI * 2) / n);
      const r = axis.at(data[idx].value) * rMax;
      pts.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
    }
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let p = 0; p < pts.length; p++) ctx.lineTo(pts[p].x, pts[p].y);
    ctx.closePath();
    ctx.fillStyle = rgba(col.a, 0.18);
    ctx.fill();
    ctx.beginPath();
    for (let p2 = 0; p2 < pts.length; p2++) {
      p2 === 0 ? ctx.moveTo(pts[p2].x, pts[p2].y) : ctx.lineTo(pts[p2].x, pts[p2].y);
    }
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    for (let h = 0; h < n; h += Math.max(1, Math.ceil(n / 8))) {
      const ang2 = -Math.PI / 2 + h * ((Math.PI * 2) / n);
      const lx = cx + Math.cos(ang2) * (rMax + 12),
        ly = cy + Math.sin(ang2) * (rMax + 12);
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(data[h].label, 60), lx, ly);
    }
    if (this.hoverIdx >= 0) {
      const hi = this.hoverIdx;
      const ang3 = -Math.PI / 2 + hi * ((Math.PI * 2) / n);
      const r3 = axis.at(data[hi].value) * rMax;
      const hx = cx + Math.cos(ang3) * r3,
        hy = cy + Math.sin(ang3) * r3;
      ctx.beginPath();
      ctx.arc(hx, hy, 6, 0, Math.PI * 2);
      ctx.fillStyle = this.theme.bg;
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
