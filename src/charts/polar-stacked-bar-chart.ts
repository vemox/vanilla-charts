import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  angleInSpan,
  fillWedge,
  layoutArcs,
  maxOf,
  snap,
} from "../core.ts";

type Row = Record<string, any>;

/** Stacked values around a cycle. Rows: `{ label, values }`. */
export class PolarStackedBarChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "grow";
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
    return this.valueRows(item.values);
  }

  override updateHover(): void {
    const cx = snap(this.w / 2),
      cy = snap(this.h / 2);
    const ang = Math.atan2(this.my - cy, this.mx - cx);
    const dist = Math.hypot(this.mx - cx, this.my - cy);
    const rMax = this.ringRadius(
        this.rows().map((row) => row.label),
        20,
      ),
      rInner = 18;
    if (dist < rInner || dist > rMax + 6) {
      this.hoverIdx = -1;
      return;
    }
    const spans = layoutArcs(this.data.map(() => 1));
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
    const cx = snap(this.w / 2),
      cy = snap(this.h / 2);
    const rMax = this.ringRadius(
        data.map((row) => row.label),
        20,
      ),
      rInner = 18;
    const spans = layoutArcs(this.data.map(() => 1));
    const maxSum =
      maxOf(
        data.map((d: Row) =>
          d.values.reduce((sum: number, v: number, s: number) => sum + (v > 0 ? v * this.presence(s) : 0), 0),
        ),
      ) || 1;
    const every = Math.max(1, Math.ceil(spans.length / 12));
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      const d = data[span.index];
      ctx.globalAlpha = this.focus(span.index);
      let r = rInner;
      for (let s = 0; s < d.values.length; s++) {
        const seg = (Math.max(0, d.values[s]) / maxSum) * (rMax - rInner) * this.growth * this.presence(s);
        if (!(seg > 0.3)) continue;
        const color = this.pale(PALETTE[s % PALETTE.length].a, s);
        fillWedge(
          ctx,
          cx,
          cy,
          r,
          r + Math.max(0.5, seg - this.css.gap / 2),
          span.a0,
          span.a1,
          color,
          this.css.gap,
        );
        r += seg;
      }
      ctx.globalAlpha = 1;
      if (span.index % every !== 0) continue;
      const midAng = (span.a0 + span.a1) / 2;
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      const side = Math.cos(midAng);
      ctx.textAlign = side > 0.2 ? "left" : side < -0.2 ? "right" : "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        this.cut(d.label, 70),
        cx + Math.cos(midAng) * (rMax + 7),
        cy + Math.sin(midAng) * (rMax + 11),
      );
    }
  }
}
