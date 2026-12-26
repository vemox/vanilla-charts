import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type Scale,
  type TooltipRow,
  clamp,
  hair,
  snap,
} from "../core.ts";

type Row = Record<string, any>;

/** A daily or yearly cycle that closes. Rows: `{ label, value }`. */
export class PolarLineChart extends ChartBase<Row> {
  protected override entrance: Entrance = "grow";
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
    const cx = snap(this.w / 2),
      cy = snap(this.h / 2);
    let ang = Math.atan2(this.my - cy, this.mx - cx);
    if (ang < -Math.PI / 2) ang += Math.PI * 2;
    const rMax = this.ringRadius(
      data.map((row) => row.label),
      18,
    );
    const reach = Math.hypot(this.mx - cx, this.my - cy);
    // Anywhere on the dial counts. The spoke under the pointer is the row.
    this.hoverIdx = reach <= rMax + 8 ? Math.round((ang + Math.PI / 2) / ((Math.PI * 2) / n)) % n : -1;
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const cx = snap(this.w / 2),
      cy = snap(this.h / 2);
    const n = this.data.length;
    if (n < 1) {
      this.drawEmpty();
      return;
    }
    const rMax = this.ringRadius(
      data.map((row) => row.label),
      18,
    );
    const axis = this.axis();
    ctx.strokeStyle = this.theme.gridStrong;
    ctx.lineWidth = hair(this.gridWidth);
    for (let ring = 1; ring <= axis.steps; ring++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (rMax * ring) / axis.steps, 0, Math.PI * 2);
      ctx.stroke();
    }
    const col = PALETTE[0];
    const pts: Point[] = [];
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
    ctx.fillStyle = this.wash(col.a, 0.18);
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
      const side = Math.cos(ang2);
      const lx = cx + side * (rMax + 7),
        ly = cy + Math.sin(ang2) * (rMax + 11);
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = side > 0.2 ? "left" : side < -0.2 ? "right" : "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(data[h].label, 60), lx, ly);
    }
    pts.slice(0, n).forEach((point, i) => this.drawCursorDot(point.x, point.y, col.a, this.lit(i)));
  }
}
