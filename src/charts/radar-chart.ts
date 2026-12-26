import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  REACH,
  type Scale,
  type TooltipRow,
  hair,
  snap,
} from "../core.ts";

type Row = Record<string, any>;

/** Several attributes per item, around a circle. Rows: `{ label, values }`. */
export class RadarChart extends ChartBase<Row> {
  protected override picks = "rows" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Radar Chart", "radar", { streamable: false, showStats: false, ...options });

    this.legendFromRows = true;
    this.start();
  }

  override initData(): void {
    this.sampleNames = ["Speed", "Power", "Range", "Comfort", "Price", "Safety"];
    this.data = ["Model A", "Model B"].map((label) => ({
      label,
      values: this.sampleNames.map(() => Math.round(Math.random() * 70 + 20)),
    }));
  }

  get axes(): string[] {
    return this.positions();
  }

  private axis(): Scale {
    return this.valueScale(this.rows().flatMap((row) => row.values ?? []));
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

    const cx = this.w / 2,
      cy = snap(this.h / 2 + (this.axes.length % 2 ? 6 : 0));
    const axis = this.axis();
    const n = this.axes.length;
    let best = -1,
      bestD = Infinity;
    const rMax = this.ringRadius(this.axes, 22);
    for (let s = 0; s < this.data.length; s++) {
      for (let a = 0; a < n; a++) {
        const ang = -Math.PI / 2 + (a / n) * Math.PI * 2;
        const r = axis.at(data[s].values[a]) * rMax;
        const x = cx + Math.cos(ang) * r,
          y = cy + Math.sin(ang) * r;
        const d = Math.hypot(this.mx - x, this.my - y);
        if (d < REACH && d < bestD) {
          bestD = d;
          best = s;
        }
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const cx = this.w / 2,
      cy = snap(this.h / 2 + (this.axes.length % 2 ? 6 : 0));
    const axes = this.axes;
    const axis = this.axis();
    const n = axes.length;
    if (n < 3) return this.drawEmpty("Need at least three axes");
    const rMax = this.ringRadius(this.axes, 22);
    ctx.strokeStyle = this.theme.gridStrong;
    ctx.lineWidth = hair(this.gridWidth);
    for (let ring = 1; ring <= axis.steps; ring++) {
      ctx.beginPath();
      for (let a = 0; a <= n; a++) {
        const ang = -Math.PI / 2 + ((a % n) / n) * Math.PI * 2;
        const r = (rMax * ring) / axis.steps;
        const x = cx + Math.cos(ang) * r,
          y = cy + Math.sin(ang) * r;
        a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let a2 = 0; a2 < n; a2++) {
      const ang2 = -Math.PI / 2 + (a2 / n) * Math.PI * 2;
      ctx.strokeStyle = this.theme.gridStrong;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang2) * rMax, cy + Math.sin(ang2) * rMax);
      ctx.stroke();
      const lx = cx + Math.cos(ang2) * (rMax + 10),
        ly = cy + Math.sin(ang2) * (rMax + 14);
      const side = Math.cos(ang2);
      ctx.textAlign = side > 0.2 ? "left" : side < -0.2 ? "right" : "center";
      ctx.fillText(this.cut(axes[a2], side > 0.2 ? this.w - lx - 2 : side < -0.2 ? lx - 2 : 140), lx, ly);
    }
    this.inOrder(this.data.length, (s2) => {
      const d = data[s2];
      ctx.globalAlpha = this.focus(s2, 0.25);
      const col = this.tone(d);
      ctx.beginPath();
      for (let a3 = 0; a3 <= n; a3++) {
        const ai = a3 % n;
        const ang3 = -Math.PI / 2 + (ai / n) * Math.PI * 2;
        const r3 = axis.at(d.values[ai]) * rMax;
        const x3 = cx + Math.cos(ang3) * r3,
          y3 = cy + Math.sin(ang3) * r3;
        a3 === 0 ? ctx.moveTo(x3, y3) : ctx.lineTo(x3, y3);
      }
      ctx.closePath();
      ctx.fillStyle = this.wash(col.a, 0.2);
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.stroke();
      for (let a4 = 0; a4 < n; a4++) {
        const ang4 = -Math.PI / 2 + (a4 / n) * Math.PI * 2;
        const r4 = axis.at(d.values[a4]) * rMax;
        const x4 = cx + Math.cos(ang4) * r4,
          y4 = cy + Math.sin(ang4) * r4;
        this.dot(x4, y4, this.pointRadius, col.a);
      }
      ctx.globalAlpha = 1;
    });
  }
}
