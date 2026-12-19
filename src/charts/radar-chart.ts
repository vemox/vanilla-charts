import { type Scale, ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class RadarChart extends ChartBase<Row> {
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
    return this.valueScale(
      this.rows().flatMap((row) => row.values ?? []),
      1,
    );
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
      cy = this.h / 2 + 6;
    const axis = this.axis();
    const n = this.axes.length;
    let best = -1,
      bestD = Infinity;
    const rMax = Math.max(12, Math.min(this.w, this.h) / 2 - 32);
    for (let s = 0; s < this.data.length; s++) {
      for (let a = 0; a < n; a++) {
        const ang = -Math.PI / 2 + (a / n) * Math.PI * 2;
        const r = axis.at(data[s].values[a]) * rMax;
        const x = cx + Math.cos(ang) * r,
          y = cy + Math.sin(ang) * r;
        const d = Math.hypot(this.mx - x, this.my - y);
        if (d < 8 && d < bestD) {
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
      cy = this.h / 2 + 6;
    const axes = this.axes;
    const axis = this.axis();
    const n = axes.length;
    if (n < 3) return this.drawEmpty("Need at least three axes");
    const rMax = Math.max(12, Math.min(this.w, this.h) / 2 - 32);
    ctx.strokeStyle = this.theme.grid;
    ctx.lineWidth = 1;
    for (let ring = 1; ring <= 4; ring++) {
      ctx.beginPath();
      for (let a = 0; a <= n; a++) {
        const ang = -Math.PI / 2 + ((a % n) / n) * Math.PI * 2;
        const r = (rMax * ring) / 4;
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
      ctx.strokeStyle = this.theme.grid;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang2) * rMax, cy + Math.sin(ang2) * rMax);
      ctx.stroke();
      const lx = cx + Math.cos(ang2) * (rMax + 10),
        ly = cy + Math.sin(ang2) * (rMax + 14);
      const side = Math.cos(ang2);
      ctx.textAlign = side > 0.2 ? "left" : side < -0.2 ? "right" : "center";
      ctx.fillText(axes[a2], lx, ly);
    }
    for (let s2 = 0; s2 < this.data.length; s2++) {
      const d = data[s2];
      const hov = s2 === this.hoverIdx;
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
      ctx.fillStyle = rgba(col.a, hov ? 0.35 : 0.18);
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth * (hov ? 1.2 : 0.8);
      ctx.stroke();
      for (let a4 = 0; a4 < n; a4++) {
        const ang4 = -Math.PI / 2 + (a4 / n) * Math.PI * 2;
        const r4 = axis.at(d.values[a4]) * rMax;
        const x4 = cx + Math.cos(ang4) * r4,
          y4 = cy + Math.sin(ang4) * r4;
        ctx.beginPath();
        ctx.arc(x4, y4, hov ? 4.5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = col.a;
        ctx.fill();
      }
    }
  }
}
