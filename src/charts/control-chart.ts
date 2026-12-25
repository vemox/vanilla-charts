import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type Scale,
  type TooltipRow,
  fixedScale,
  maxOf,
  meanOf,
  minOf,
  niceScale,
  pointAt,
  stdevOf,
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
  protected override entrance: Entrance = "wipe";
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
    const { left, right } = this.pad;
    this.hoverIdx = pointAt(this.mx, left, this.w - left - right, this.data.length);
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
    for (const limit of [high, low]) {
      this.reference(PAD.left, yFor(limit), PAD.left + w, yFor(limit), this.theme.bad);
    }
    this.rule(PAD.left, yFor(mean), PAD.left + w, yFor(mean), this.theme.hairline);
    const col = PALETTE[0];
    const pts: Point[] = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + (i / (this.data.length - 1)) * w;
      pts.push({ x: x, y: yFor(data[i].y) });
    }
    ctx.beginPath();
    for (let k = 0; k < pts.length; k++) {
      k === 0 ? ctx.moveTo(pts[k].x, pts[k].y) : ctx.lineTo(pts[k].x, pts[k].y);
    }
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    for (let j = 0; j < pts.length; j++) {
      const out = data[j].y > high || data[j].y < low;
      if (pts.length > 60 && !out && this.lit(j) === 0) continue;
      this.dot(pts[j].x, pts[j].y, out ? this.css.hoverRadius : this.swell(j), out ? this.theme.bad : col.a);
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
