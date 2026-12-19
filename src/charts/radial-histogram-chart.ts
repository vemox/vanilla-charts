import {
  ChartBase,
  maxOf,
  layoutArcs,
  arcGap,
  angleInSpan,
  fillWedge,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class RadialHistogramChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Radial Histogram", "radialhistogram", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    const bins = 16;
    this.data = [];
    for (let i = 0; i < bins; i++)
      this.data.push({
        label: `${Math.round((i / bins) * 360)}°`,
        value: Math.round(Math.random() * 80 + 10),
      });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const cx = this.w / 2,
      cy = this.h / 2;
    const dist = Math.hypot(this.mx - cx, this.my - cy);
    const rInner = 18,
      rMax = Math.max(12, Math.min(this.w, this.h) / 2 - 14);
    if (dist < rInner || dist > rMax + 4) {
      this.hoverIdx = -1;
      return;
    }
    const ang = Math.atan2(this.my - cy, this.mx - cx);
    const spans = layoutArcs(
      this.data.map(() => 1),
      { start: 0, gap: arcGap(rMax, 1.4) },
    );
    this.hoverIdx = -1;
    for (let i = 0; i < spans.length; i++) {
      if (angleInSpan(ang, spans[i].a0, spans[i].a1)) {
        const r =
          rInner +
          (data[spans[i].index].value / (maxOf(data.map((d: Row) => d.value)) || 1)) * (rMax - rInner);
        if (dist <= r + 4) {
          this.hoverIdx = spans[i].index;
          return;
        }
      }
    }
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const cx = this.w / 2,
      cy = this.h / 2;
    const rInner = 18,
      rMax = Math.max(12, Math.min(this.w, this.h) / 2 - 14);
    const maxC = maxOf(data.map((d: Row) => d.value)) || 1;
    const spans = layoutArcs(
      this.data.map(() => 1),
      { start: 0, gap: arcGap(rMax, 1.4) },
    );
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      const d = data[span.index];
      const hov = span.index === this.hoverIdx;
      const col = this.tone(d);
      const r = rInner + (Math.max(0, d.value || 0) / maxC) * (rMax - rInner);
      const grad = ctx.createRadialGradient(cx, cy, rInner, cx, cy, Math.max(r, rInner + 1));
      grad.addColorStop(0, col.b);
      grad.addColorStop(1, col.a);
      fillWedge(ctx, cx, cy, rInner, hov ? r + 2 : r, span.a0, span.a1, grad);
    }
  }
}
