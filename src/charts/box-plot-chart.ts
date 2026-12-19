import {
  type Scale,
  quartiles,
  ChartBase,
  rgba,
  roundRect,
  fitRadius,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class BoxPlotChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Box Plot", "boxplot", { streamable: false, showStats: false, ...options });
    this.labelMode = "slot";
    this.start();
  }

  override initData(): void {
    this.data = ["North", "South", "East", "West", "Central"].map((label) => {
      const center = Math.random() * 40 + 35;
      return {
        label,
        values: Array.from(
          { length: 30 },
          () => +(center + (Math.random() + Math.random() + Math.random() - 1.5) * 30).toFixed(1),
        ),
      };
    });
  }

  override shape(row: Row, index: number): Row {
    const five = Array.isArray(row.values) ? quartiles(row.values) : null;
    return { ...super.shape(row, index), ...five };
  }

  private axis(): Scale {
    return this.valueScale(this.rows().flatMap((d) => [d.min, d.max]));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: "Median: " + this.fmt(item.median), color: this.tone(item).a },
      { label: "Q1-Q3: " + this.fmt(item.q1) + " - " + this.fmt(item.q3), color: this.theme.muted },
    ];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (data.length === 0) return;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (!(w > 0) || !(h > 0)) return;
    const axis = this.axis();
    const slot = w / data.length;
    const boxW = slot * 0.4;
    const yFor = (v: number) => PAD.top + h - axis.at(v) * h;
    const i = Math.floor((this.mx - PAD.left) / slot);
    if (i < 0 || i >= data.length) return;
    const d = data[i];
    const cx = PAD.left + i * slot + slot / 2;
    const yMin = yFor(d.min),
      yMax = yFor(d.max),
      yQ1 = yFor(d.q1),
      yQ3 = yFor(d.q3);
    const onWhisker =
      Math.abs(this.mx - cx) <= 4 &&
      this.my >= Math.min(yMin, yMax) - 2 &&
      this.my <= Math.max(yMin, yMax) + 2;
    const onBox =
      Math.abs(this.mx - cx) <= boxW / 2 + 2 &&
      this.my >= Math.min(yQ1, yQ3) - 2 &&
      this.my <= Math.max(yQ1, yQ3) + 2;
    if (onWhisker || onBox) this.hoverIdx = i;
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
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const slot = w / this.data.length;
    const boxW = slot * 0.4;
    const yFor = (v: any) => PAD.top + h - axis.at(v) * h;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      if (!Number.isFinite(d.median)) continue;
      const cx = PAD.left + i * slot + slot / 2;
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      ctx.strokeStyle = col.a;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, yFor(d.min));
      ctx.lineTo(cx, yFor(d.q1));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, yFor(d.q3));
      ctx.lineTo(cx, yFor(d.max));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - boxW / 4, yFor(d.min));
      ctx.lineTo(cx + boxW / 4, yFor(d.min));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - boxW / 4, yFor(d.max));
      ctx.lineTo(cx + boxW / 4, yFor(d.max));
      ctx.stroke();
      const grad = ctx.createLinearGradient(0, yFor(d.q3), 0, yFor(d.q1));
      grad.addColorStop(0, rgba(col.a, 0.5));
      grad.addColorStop(1, rgba(col.b, 0.3));
      ctx.globalAlpha = hov ? 1 : 0.9;
      const boxH = yFor(d.q1) - yFor(d.q3);
      const rr = fitRadius(boxW, boxH, 3);
      roundRect(ctx, cx - boxW / 2, yFor(d.q3), boxW, boxH, rr);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = col.a;
      roundRect(ctx, cx - boxW / 2, yFor(d.q3), boxW, boxH, rr);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = this.theme.fg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - boxW / 2, yFor(d.median));
      ctx.lineTo(cx + boxW / 2, yFor(d.median));
      ctx.stroke();
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
