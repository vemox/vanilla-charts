import {
  ChartBase,
  PALETTE,
  rgba,
  clamp,
  maxOf,
  groupedBarLayout,
  roundRect,
  fitRadius,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class ComparisonBarsMiniChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Comparison Bars", "comparisonbars", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.nameSeries(["Previous", "Current"], [7, 0]);
    this.start();
  }

  override initData(): void {
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri"];
    this.data = [];
    for (let i = 0; i < labels.length; i++)
      this.data.push({ label: labels[i], values: [Math.random() * 60 + 20, Math.random() * 60 + 20] });
  }

  override shape(row: Row, index: number): Row {
    return {
      ...super.shape(row, index),
      prev: Number(row.values?.[0]) || 0,
      curr: Number(row.values?.[1]) || 0,
    };
  }

  override addData(): void {
    const data = this.data;

    for (let i = 0; i < this.data.length; i++)
      data[i].values[1] = clamp(data[i].values[1] + (Math.random() - 0.5) * 14, 10, 90);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: `${this.series[0]} ${this.fmt(item.prev)}`, color: this.theme.muted },
      { label: `${this.series[1]} ${this.fmt(item.curr)}`, color: PALETTE[0].a },
    ];
  }

  override updateHover(): void {
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const maxV = maxOf(data.map((d: Row) => Math.max(d.prev, d.curr))) * 1.15 || 1;
    const layout = groupedBarLayout(this.w, data.length, 2);
    if (!(layout.slot > 0)) return;
    const i = Math.floor(this.mx / layout.slot);
    if (i < 0 || i >= data.length) return;
    const base = this.h - 14;
    const x0 = i * layout.slot + layout.pad;
    const ph = (data[i].prev / maxV) * (this.h - 14);
    const ch2 = (data[i].curr / maxV) * (this.h - 14);
    const onPrev =
      this.mx >= x0 - 1 && this.mx <= x0 + layout.bar + 1 && this.my >= base - ph - 2 && this.my <= base + 2;
    const x1 = x0 + layout.bar + layout.innerGap;
    const onCurr =
      this.mx >= x1 - 1 && this.mx <= x1 + layout.bar + 1 && this.my >= base - ch2 - 2 && this.my <= base + 2;
    if (onPrev || onCurr) this.hoverIdx = i;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const maxV = maxOf(data.map((d: Row) => Math.max(d.prev, d.curr))) * 1.15 || 1;
    const layout = groupedBarLayout(this.w, this.data.length, 2);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const x0 = i * layout.slot + layout.pad;
      const ph = (d.prev / maxV) * (this.h - 14),
        ch2 = (d.curr / maxV) * (this.h - 14);
      ctx.fillStyle = hov ? this.ink(0.55) : this.ink(0.32);
      roundRect(ctx, x0, this.h - 14 - ph, layout.bar, ph, fitRadius(layout.bar, ph, this.barRadius * 0.5));
      ctx.fill();
      ctx.fillStyle = hov ? PALETTE[0].a : rgba(PALETTE[0].a, 0.8);
      roundRect(
        ctx,
        x0 + layout.bar + layout.innerGap,
        this.h - 14 - ch2,
        layout.bar,
        ch2,
        fitRadius(layout.bar, ch2, this.barRadius * 0.5),
      );
      ctx.fill();
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(600, 9);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(d.label, i * layout.slot + layout.slot / 2, this.h - 12);
    }
  }
}
