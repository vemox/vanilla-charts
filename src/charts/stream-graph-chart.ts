import {
  ChartBase,
  PALETTE,
  rgba,
  fillSmoothBand,
  hitEvenRibbon,
  maxOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class StreamGraphChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Stream Graph", "streamgraph", { streamable: false, showStats: false, ...options });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 16; i++)
      this.data.push({
        x: i + 1,
        values: [0, 1, 2, 3].map(() => Math.round(Math.random() * 30 + 5)),
      });
  }

  /** Negative and missing values count as zero. */
  override shape(row: Row, index: number): Row {
    const base = super.shape(row, index);
    return {
      ...base,
      values: this.series.map((_, i) => Math.max(0, Number(base.values[i]) || 0)),
    };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.series.map((name, i) => ({
      label: `${name}: ${this.fmt(item.values?.[i])}`,
      color: PALETTE[i % PALETTE.length].a,
    }));
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    if (data.length < 2) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - 20;
    const sums = data.map((d: Row) => (d.values || []).reduce((a: number, b: number) => a + b, 0));
    const maxSum = maxOf(sums) || 1;
    const mid = PAD.top + h / 2;
    this.hoverIdx = hitEvenRibbon(
      this.mx,
      this.my,
      data.length,
      PAD.left,
      w,
      (i: number) => mid - (sums[i] / 2 / maxSum) * h,
      (i: number) => mid + (sums[i] / 2 / maxSum) * h,
      6,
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
      h = this.h - PAD.top - 20;
    const sums = data.map((d: Row) => d.values.reduce((a: any, b: any) => a + b, 0));
    const maxSum = maxOf(sums) || 1;
    let baselines = data.map((d: Row) => {
      const s = d.values.reduce((a: any, b: any) => a + b, 0);
      return -s / 2;
    });
    const count = this.series.length;
    for (let s2 = 0; s2 < count; s2++) {
      const col = PALETTE[s2 % PALETTE.length];
      const topPts = [],
        botPts = [];
      const base = baselines.slice();
      for (let i = 0; i < this.data.length; i++) {
        const x = PAD.left + (i / (this.data.length - 1)) * w;
        const val = data[i].values[s2];
        const yBot = PAD.top + h / 2 - (base[i] / maxSum) * h;
        const yTop = PAD.top + h / 2 - ((base[i] + val) / maxSum) * h;
        topPts.push({ x: x, y: yTop });
        botPts.push({ x: x, y: yBot });
        base[i] += val;
      }
      baselines = base;
      const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + h);
      grad.addColorStop(0, rgba(col.a, 0.85));
      grad.addColorStop(1, rgba(col.a, 0.45));
      fillSmoothBand(ctx, topPts, botPts);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    this.drawRowLabels(PAD.left, PAD.top + h - 8, w);
  }
}
