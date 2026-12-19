import { ChartBase, PALETTE, rgba, distToSegment, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class CyclePlotChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Cycle Plot", "cycleplot", { streamable: false, showStats: false, ...options });
    this.yField = "values";
    this.start();
  }

  override initData(): void {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    this.data = months.map((label, m) => {
      const base = 50 + Math.sin((m / 12) * Math.PI * 2) * 20;
      return {
        label,
        values: [0, 1, 2, 3].map((year) => Math.round(base + (year - 1.5) * 4 + (Math.random() - 0.5) * 8)),
      };
    });
  }

  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), years: Array.isArray(row.values) ? row.values : [] };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: "Average " + this.fmt(item.years.reduce((a: any, b: any) => a + b, 0) / item.years.length),
        color: PALETTE[3].a,
      },
    ];
  }

  override updateHover(): void {
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length || !(this.w > 0)) return;
    const slot = this.w / data.length;
    const h = this.h - 20;
    const i = Math.floor(this.mx / slot);
    if (i < 0 || i >= data.length) return;
    const years = data[i].years;
    const axis = this.yScale();
    if (years.length < 2) return;
    const cx0 = slot * i;
    let best = 99;
    for (let y = 0; y < years.length - 1; y++) {
      const x0 = cx0 + ((y + 0.5) / years.length) * slot;
      const x1 = cx0 + ((y + 1.5) / years.length) * slot;
      const y0 = 4 + h - axis.at(years[y]) * h;
      const y1 = 4 + h - axis.at(years[y + 1]) * h;
      const hit = distToSegment(this.mx, this.my, x0, y0, x1, y1);
      if (hit.dist < best) best = hit.dist;
    }
    if (best <= 10) this.hoverIdx = i;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const slot = this.w / this.data.length;
    const h = this.h - 20;
    const col = PALETTE[3];
    const axis = this.yScale();
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const cx0 = slot * i;
      if (i > 0) {
        ctx.strokeStyle = this.theme.grid;
        ctx.beginPath();
        ctx.moveTo(cx0, 4);
        ctx.lineTo(cx0, h + 4);
        ctx.stroke();
      }
      const pts = [];
      for (let y = 0; y < d.years.length; y++) {
        const x = cx0 + ((y + 0.5) / d.years.length) * slot;
        const yy = 4 + h - axis.at(d.years[y]) * h;
        pts.push({ x: x, y: yy });
      }
      const mean = d.years.reduce((a: any, b: any) => a + b, 0) / d.years.length;
      const meanY = 4 + h - axis.at(mean) * h;
      ctx.strokeStyle = this.theme.hairline;
      ctx.beginPath();
      ctx.moveTo(cx0 + 2, meanY);
      ctx.lineTo(cx0 + slot - 2, meanY);
      ctx.stroke();
      ctx.beginPath();
      for (let p = 0; p < pts.length; p++) {
        p === 0 ? ctx.moveTo(pts[p].x, pts[p].y) : ctx.lineTo(pts[p].x, pts[p].y);
      }
      ctx.strokeStyle = hov ? col.a : rgba(col.a, 0.6);
      ctx.lineWidth = this.lineWidth * (hov ? 1 : 0.7);
      ctx.stroke();
      for (let q = 0; q < pts.length; q++) {
        ctx.beginPath();
        ctx.arc(pts[q].x, pts[q].y, hov ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = col.a;
        ctx.fill();
      }
    }
    this.drawRowLabels(0, h - 2, this.w, "slot");
  }
}
