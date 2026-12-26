import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  angleInSpan,
  fillWedge,
  layoutArcs,
  snap,
} from "../core.ts";

type Row = Record<string, any>;

/** Parts of a whole in half the height. Rows: `{ label, value }`. */
export class SemicircleDonutChart extends ChartBase<Row> {
  protected override picks = "rows" as const;
  protected override entrance: Entrance = "sweep";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Semicircle Donut", "semidonut", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.legendFromRows = true;
    this.start();
  }

  override initData(): void {
    this.data = ["Rent", "Salaries", "Tools"].map((label) => ({
      label,
      value: Math.round(Math.random() * 40 + 15),
    }));
  }

  private get total(): number {
    return this.rows().reduce((sum, row) => sum + Math.max(0, row.value || 0), 0);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: `${this.fmt(item.value)} — ${Math.round((item.value / (this.total || 1)) * 100)}%`,
        color: this.tone(item).a,
      },
    ];
  }

  private geom(): { cx: number; cy: number; rOuter: number; rInner: number } {
    const cy = snap(this.h - 6);
    const rOuter = Math.max(12, Math.min(this.w / 2 - 8, cy - 6));
    return {
      cx: snap(this.w / 2),
      cy,
      rOuter,
      rInner: Math.round(rOuter * (1 - (this.css.donutThickness || 0.32))),
    };
  }

  override updateHover(): void {
    const { cx, cy, rOuter, rInner } = this.geom();
    const dx = this.mx - cx;
    const dy = this.my - cy;
    const dist = Math.hypot(dx, dy);
    this.hoverIdx = -1;
    if (dy > 6 || dist < rInner || dist > rOuter + 4) return;
    const ang = Math.atan2(dy, dx);
    const spans = this.spans();
    this.hoverIdx = spans.find((span) => angleInSpan(ang, span.a0, span.a1))?.index ?? -1;
  }

  private spans() {
    return layoutArcs(
      this.rows().map((d: Row) => d.value),
      { start: Math.PI, span: Math.PI },
    );
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const { cx, cy, rOuter, rInner } = this.geom();
    const total = this.total;
    const spans = this.spans();
    if (!spans.length || !(total > 0)) {
      this.drawEmpty();
      return;
    }
    for (const span of spans) {
      if (this.focus(span.index) === 0) continue;
      ctx.globalAlpha = this.focus(span.index);
      fillWedge(ctx, cx, cy, rInner, rOuter, span.a0, span.a1, this.tone(data[span.index]).a, this.css.gap);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, Math.min(36, Math.max(14, Math.round(rInner * 0.28))));
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(this.short(total), cx, cy - 20);
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.fillText(this.options.caption ?? "Total", cx, cy - 3);
  }
}
