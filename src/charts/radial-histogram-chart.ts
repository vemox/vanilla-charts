import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  angleInSpan,
  fillWedge,
  hair,
  layoutArcs,
  maxOf,
} from "../core.ts";

type Row = Record<string, any>;

/** Counts per direction or hour. Rows: `{ label, value }`. */
export class RadialHistogramChart extends ChartBase<Row> {
  protected override entrance: Entrance = "grow";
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
    return [{ label: this.fmt(item.value), color: this.shade(item).a }];
  }

  /** The bars are one series, so they share a color unless a row brings its own. */
  private shade(row: Row): { a: string; b: string } {
    return this.tone(row.color || row._raw.idx != null ? row : { idx: 0 });
  }

  override updateHover(): void {
    const data = this.rows();
    const cx = this.w / 2,
      cy = this.h / 2;
    const dist = Math.hypot(this.mx - cx, this.my - cy);
    const rInner = Math.min(18, this.h / 8),
      rMax = this.ringRadius(
        data.map((row) => row.label),
        20,
      );
    if (dist < rInner || dist > rMax + 4) {
      this.hoverIdx = -1;
      return;
    }
    const ang = Math.atan2(this.my - cy, this.mx - cx);
    const spans = layoutArcs(this.data.map(() => 1));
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
    const rInner = Math.min(18, this.h / 8),
      rMax = this.ringRadius(
        data.map((row) => row.label),
        20,
      );
    const maxC = maxOf(data.map((d: Row) => d.value)) || 1;
    const spans = layoutArcs(this.data.map(() => 1));
    ctx.strokeStyle = this.theme.grid;
    ctx.lineWidth = hair(this.gridWidth);
    for (const share of [0.5, 1]) {
      ctx.beginPath();
      ctx.arc(cx, cy, rInner + share * (rMax - rInner), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = this.font;
    ctx.textBaseline = "middle";
    const every = Math.max(1, Math.ceil(spans.length / 12));
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      const d = data[span.index];
      const r = rInner + (Math.max(0, d.value || 0) / maxC) * (rMax - rInner) * this.growth;
      ctx.globalAlpha = this.focus(span.index);
      fillWedge(ctx, cx, cy, rInner, r, span.a0, span.a1, this.shade(d).a, this.css.gap);
      ctx.globalAlpha = 1;
      if (span.index % every !== 0) continue;
      const angle = (span.a0 + span.a1) / 2;
      const side = Math.cos(angle);
      ctx.textAlign = side > 0.2 ? "left" : side < -0.2 ? "right" : "center";
      ctx.fillStyle = this.theme.muted;
      ctx.fillText(this.cut(d.label, 60), cx + side * (rMax + 6), cy + Math.sin(angle) * (rMax + 10));
    }
  }
}
