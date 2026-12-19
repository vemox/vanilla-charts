import {
  niceScale,
  type Scale,
  fixedScale,
  stdevOf,
  meanOf,
  minOf,
  ChartBase,
  PALETTE,
  rgba,
  hitEvenPolyline,
  maxOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export interface ControlOptions extends ChartOptions {
  /** Center line. Default: the mean of the rows. */
  mean?: number;
  /** Standard deviation. Default: the sample standard deviation of the rows. */
  sigma?: number;
  /** Distance of the limits from the center, in standard deviations. Default 3. */
  limits?: number;
}

export class ControlChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ControlOptions) {
    super(container, "Control Chart", "controlchart", {
      streamable: true,
      showStats: false,
      maxPts: 30,
      ...options,
    });
    this.nameSeries([], [0]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 24; i++)
      this.data.push({ x: i + 1, y: 50 + (Math.random() + Math.random() - 1) * 9 + (i === 16 ? 34 : 0) });
  }

  /** Center line and control limits. They come from the rows unless an option fixes them. */
  private limits(): { mean: number; low: number; high: number } {
    const values = this.rows().map((row) => row.y);
    const given = this.options as ControlOptions;
    const mean = given.mean ?? meanOf(values) ?? 0;
    const reach = (given.sigma ?? stdevOf(values)) * (given.limits ?? 3);
    return { mean, low: mean - reach, high: mean + reach };
  }

  private axis(): Scale {
    const { low, high } = this.limits();
    const domain = this.options.yDomain;
    if (domain) return fixedScale(domain[0], domain[1]);
    const values = this.rows().map((row) => row.y);
    return niceScale(Math.min(low, minOf(values, low)), Math.max(high, maxOf(values, high)));
  }

  override addData(): void {
    this.data.push({
      x: this.nextX(),
      y: 50 + (Math.random() + Math.random() - 1) * 9 + (Math.random() > 0.95 ? 34 : 0),
    });
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const { low, high } = this.limits();
    const out = item.y > high || item.y < low;
    const rows = [{ label: this.fmt(item.y), color: out ? this.theme.bad : PALETTE[0].a }];
    if (out)
      rows.push({
        label: item.y > high ? "Above the upper limit" : "Below the lower limit",
        color: this.theme.bad,
      });
    return rows;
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
    this.hoverIdx = hitEvenPolyline(
      this.mx,
      this.my,
      rows.length,
      PAD.left,
      w,
      (i: number) => base - axis.at(rows[i].y) * h,
      14,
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
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const yFor = (v: number) => PAD.top + h - axis.at(v) * h;
    const { mean, low, high } = this.limits();
    ctx.strokeStyle = rgba(this.theme.bad, 0.4);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(PAD.left, yFor(high));
    ctx.lineTo(PAD.left + w, yFor(high));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(PAD.left, yFor(low));
    ctx.lineTo(PAD.left + w, yFor(low));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = this.theme.hairline;
    ctx.beginPath();
    ctx.moveTo(PAD.left, yFor(mean));
    ctx.lineTo(PAD.left + w, yFor(mean));
    ctx.stroke();
    const col = PALETTE[0];
    const pts = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + (i / (this.data.length - 1)) * w;
      pts.push({ x: x, y: yFor(data[i].y) });
    }
    ctx.beginPath();
    for (let k = 0; k < pts.length; k++) {
      k === 0 ? ctx.moveTo(pts[k].x, pts[k].y) : ctx.lineTo(pts[k].x, pts[k].y);
    }
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth * 0.8;
    ctx.stroke();
    for (let j = 0; j < pts.length; j++) {
      const out = data[j].y > high || data[j].y < low;
      const hov = j === this.hoverIdx;
      ctx.beginPath();
      ctx.arc(pts[j].x, pts[j].y, hov ? 6 : out ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = out ? this.theme.bad : col.a;
      ctx.fill();
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
