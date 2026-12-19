import {
  type Scale,
  ChartBase,
  PALETTE,
  rgba,
  hitEvenFill,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class LayeredAreaChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Layered Area", "layered", { streamable: false, showStats: false, ...options });

    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => ({
      label,
      values: [
        Math.round(Math.random() * 140 + 330),
        Math.round(Math.random() * 180 + 180),
        Math.round(Math.random() * 160 + 30),
      ],
    }));
  }

  private axis(): Scale {
    return this.valueScale(this.rows().flatMap((row) => row.values ?? []));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.series.map((name, i) => ({
      label: `${name}: ${this.fmt(item.values?.[i])}`,
      color: PALETTE[i % PALETTE.length].a,
    }));
  }

  override updateHover(): void {
    const PAD = this.pad;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (this.data.length < 2 || !(w > 0) || !(h > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const rows = this.rows();
    const axis = this.axis();
    const base = PAD.top + h;
    this.hoverIdx = hitEvenFill(
      this.mx,
      this.my,
      rows.length,
      PAD.left,
      w,
      (i: number) => {
        let top = 0;
        const vals = rows[i].values;
        for (let s = 0; s < vals.length; s++) if (vals[s] > top) top = vals[s];
        return base - axis.at(top) * h;
      },
      base,
      8,
    );
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.axis();
    const count = this.series.length;
    const base = PAD.top + h - axis.inside(0) * h;
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    // The first series is usually the largest, so it goes to the back.
    for (let s = 0; s < count; s++) {
      const col = PALETTE[s % PALETTE.length];
      const pts = [];
      for (let i = 0; i < this.data.length; i++) {
        const x = PAD.left + (i / (this.data.length - 1)) * w;
        const y = PAD.top + h - axis.at(data[i].values?.[s] ?? 0) * h;
        pts.push({ x: x, y: y });
      }
      const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + h);
      grad.addColorStop(0, rgba(col.a, 0.4));
      grad.addColorStop(1, rgba(col.a, 0.03));
      ctx.beginPath();
      ctx.moveTo(pts[0].x, base);
      for (let p = 0; p < pts.length; p++) ctx.lineTo(pts[p].x, pts[p].y);
      ctx.lineTo(pts[pts.length - 1].x, base);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.beginPath();
      for (let q = 0; q < pts.length; q++) {
        q === 0 ? ctx.moveTo(pts[q].x, pts[q].y) : ctx.lineTo(pts[q].x, pts[q].y);
      }
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth * 0.8;
      ctx.stroke();
    }
    if (this.hoverIdx >= 0) {
      const x = PAD.left + (this.hoverIdx / (this.data.length - 1)) * w;
      ctx.strokeStyle = this.theme.hairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, PAD.top);
      ctx.lineTo(x, PAD.top + h);
      ctx.stroke();
      for (let s2 = 0; s2 < count; s2++) {
        const col2 = PALETTE[s2 % PALETTE.length];
        const y2 = PAD.top + h - axis.at(data[this.hoverIdx].values?.[s2] ?? 0) * h;
        ctx.beginPath();
        ctx.arc(x, y2, 4, 0, Math.PI * 2);
        ctx.fillStyle = col2.a;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = this.theme.bg;
        ctx.stroke();
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
