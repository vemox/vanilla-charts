import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type Scale,
  type TooltipRow,
  quartiles,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Median, quartiles, and whiskers per group. Rows: `{ label, values }`. */
export class BoxPlotChart extends ChartBase<Row> {
  protected override entrance: Entrance = "grow";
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
    const { left, right } = this.pad;
    this.hoverIdx = slotAt(this.mx, left, this.w - left - right, this.data.length);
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
    const boxW = Math.min(44, slot * 0.44);
    const yFor = (v: any) => PAD.top + h - axis.at(v) * h;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      if (!Number.isFinite(d.median)) continue;
      const cx = PAD.left + i * slot + slot / 2;

      const col = this.tone(d);
      ctx.globalAlpha = this.focus(i);
      this.whiskers(cx, boxW, yFor(d.max), yFor(d.q3), yFor(d.median), yFor(d.q1), yFor(d.min), col.a);
      ctx.globalAlpha = 1;
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
