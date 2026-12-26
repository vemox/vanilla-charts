import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Each month's trend across the years. Rows: `{ label, values }`. */
export class CyclePlotChart extends ChartBase<Row> {
  protected override entrance: Entrance = "wipe";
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
        color: PALETTE[6].a,
      },
    ];
  }

  private get span(): { left: number; w: number } {
    return { left: this.pad.left, w: this.w - this.pad.left - 8 };
  }

  override updateHover(): void {
    const { left, w } = this.span;
    this.hoverIdx = slotAt(this.mx, left, w, this.data.length);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const { left, w } = this.span;
    const slot = w / this.data.length;
    const h = this.h - 34;
    const col = PALETTE[6];
    const axis = this.yScale();
    this.drawYAxis(left, 8, w, h, axis);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      ctx.globalAlpha = this.focus(i);
      const cx0 = left + slot * i;
      if (i > 0) {
        this.rule(cx0, 8, cx0, h + 8, this.theme.grid);
      }
      const pts: Point[] = [];
      for (let y = 0; y < d.years.length; y++) {
        const x = cx0 + ((y + 0.5) / d.years.length) * slot;
        const yy = 8 + h - axis.at(d.years[y]) * h;
        pts.push({ x: x, y: yy });
      }
      const mean = d.years.reduce((a: any, b: any) => a + b, 0) / d.years.length;
      const meanY = 8 + h - axis.at(mean) * h;
      this.rule(cx0 + 2, meanY, cx0 + slot - 2, meanY, this.theme.hairline);
      ctx.beginPath();
      for (let p = 0; p < pts.length; p++) {
        p === 0 ? ctx.moveTo(pts[p].x, pts[p].y) : ctx.lineTo(pts[p].x, pts[p].y);
      }
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.stroke();
      for (let q = 0; q < pts.length; q++) {
        this.dot(pts[q].x, pts[q].y, Math.min(this.pointRadius, 2.5), col.a, this.css.ringWidth / 2);
      }
      ctx.globalAlpha = 1;
    }
    this.drawRowLabels(left, h + 8, w, "slot");
  }
}
