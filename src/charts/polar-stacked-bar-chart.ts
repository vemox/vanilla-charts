import {
  ChartBase,
  PALETTE,
  rgba,
  maxOf,
  layoutArcs,
  arcGap,
  angleInSpan,
  fillWedge,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class PolarStackedBarChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Polar Stacked Bar", "polarstacked", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => ({
      label,
      values: [0, 1, 2].map(() => Math.round(Math.random() * 20 + 5)),
    }));
  }

  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), values: Array.isArray(row.values) ? row.values : [] };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.series.map((name, i) => ({
      label: `${name}: ${this.fmt(item.values?.[i])}`,
      color: PALETTE[i % PALETTE.length].a,
    }));
  }

  override updateHover(): void {
    const cx = this.w / 2,
      cy = this.h / 2;
    const ang = Math.atan2(this.my - cy, this.mx - cx);
    const dist = Math.hypot(this.mx - cx, this.my - cy);
    const rMax = Math.max(12, Math.min(this.w, this.h) / 2 - 32),
      rInner = 18;
    if (dist < rInner || dist > rMax + 6) {
      this.hoverIdx = -1;
      return;
    }
    const spans = layoutArcs(
      this.data.map(() => 1),
      { gap: arcGap(rMax, 1.6) },
    );
    this.hoverIdx = -1;
    for (let i = 0; i < spans.length; i++) {
      if (angleInSpan(ang, spans[i].a0, spans[i].a1)) {
        this.hoverIdx = spans[i].index;
        return;
      }
    }
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const cx = this.w / 2,
      cy = this.h / 2;
    const rMax = Math.max(12, Math.min(this.w, this.h) / 2 - 32),
      rInner = 18;
    const spans = layoutArcs(
      this.data.map(() => 1),
      { gap: arcGap(rMax, 1.6) },
    );
    const maxSum =
      maxOf(data.map((d: Row) => d.values.reduce((a: any, b: any) => a + (b > 0 ? b : 0), 0))) || 1;
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      const d = data[span.index];
      const hov = span.index === this.hoverIdx;
      let r = rInner;
      for (let s = 0; s < d.values.length; s++) {
        const seg = (Math.max(0, d.values[s]) / maxSum) * (rMax - rInner);
        if (!(seg > 0.3)) continue;
        const col = PALETTE[s % PALETTE.length];
        const r0 = r === rInner ? r : r - 0.65;
        fillWedge(ctx, cx, cy, r0, r + seg, span.a0, span.a1, hov ? col.a : rgba(col.a, 0.86));
        r += seg;
      }
      const midAng = (span.a0 + span.a1) / 2;
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        this.cut(d.label, 70),
        cx + Math.cos(midAng) * (rMax + 14),
        cy + Math.sin(midAng) * (rMax + 14),
      );
    }
  }
}
