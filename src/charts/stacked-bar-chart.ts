import {
  type Scale,
  sumOf,
  crisp,
  ChartBase,
  PALETTE,
  fillStackedColumn,
  bandLayout,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class StackedBarChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Stacked Bar", "stacked", { maxPts: 10, showStats: false, ...options });
    this.labelMode = "slot";
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 10; i++) this.addData();
  }

  override addData(): void {
    this.data.push({
      x: this.nextX(),
      values: [300, 400, 600].map((base) => Math.round(Math.random() * 500 + base)),
    });
    if (this.data.length > this.maxPts) this.data.shift();
  }

  /** Positive values stack up from zero, negative ones down. */
  private axis(): Scale {
    const sums = this.rows().flatMap((row) => {
      const values: number[] = row.values ?? [];
      return [sumOf(values.filter((v) => v > 0)), sumOf(values.filter((v) => v < 0))];
    });
    return this.valueScale(sums);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.series.map((name, i) => ({
      label: `${name}: ${this.fmt(item.values?.[i])}`,
      color: PALETTE[i % PALETTE.length].a,
    }));
  }

  override updateHover(): void {
    const PAD = this.pad;
    this.hit = null;
    this.hoverIdx = -1;
    if (this.data.length === 0) return;
    const rows = this.rows();
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.axis();
    const span = axis.hi - axis.lo;
    const baseline = PAD.top + h - axis.inside(0) * h;
    const band = bandLayout(w, rows.length, 0.72);
    for (let i = 0; i < rows.length; i++) {
      const bx = PAD.left + i * band.slot + (band.slot - band.size) / 2;
      if (this.mx < bx || this.mx > bx + band.size) continue;
      let p = 0,
        n = 0,
        vs = rows[i].values || [];
      for (let s = 0; s < vs.length; s++) {
        if (vs[s] >= 0) p += vs[s];
        else n += vs[s];
      }
      const yTop = baseline - (p / span) * h;
      const yBot = baseline - (n / span) * h;
      if (this.my >= yTop && this.my <= yBot) {
        this.hoverIdx = i;
        this.hit = {
          datum: rows[i],
          sourceIndex: i,
          markType: "stack",
          distancePx: 0,
          anchorX: bx + band.size / 2,
          anchorY: (yTop + yBot) / 2,
        };
        return;
      }
    }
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
    const axis = this.axis();
    const span = axis.hi - axis.lo;
    const baseline = PAD.top + h - axis.inside(0) * h;
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    if (axis.lo < 0) {
      ctx.strokeStyle = this.theme.hairline;
      ctx.beginPath();
      ctx.moveTo(PAD.left, crisp(baseline));
      ctx.lineTo(PAD.left + w, crisp(baseline));
      ctx.stroke();
    }
    const band = bandLayout(w, this.data.length, 0.72);
    const barW = band.size;
    for (let i = 0; i < this.data.length; i++) {
      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2;
      const hov = i === this.hoverIdx;
      const pieces = [];
      const vals2 = data[i].values ?? [];
      for (let s = 0; s < vals2.length; s++) {
        pieces.push({ size: (vals2[s] / span) * h, fillStyle: PALETTE[s % PALETTE.length].a });
      }
      ctx.globalAlpha = hov ? 1 : 0.92;
      fillStackedColumn(ctx, bx, baseline, barW, pieces, this.barRadius);
      ctx.globalAlpha = 1;
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
