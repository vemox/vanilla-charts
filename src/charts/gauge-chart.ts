import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  angleInSpan,
  clamp,
  fillWedge,
  layoutArcs,
} from "../core.ts";

type Row = Record<string, any>;

/** One arc per row on a full circle of `max` (default 100). The center shows the sum. */
export class GaugeChart extends ChartBase<Row> {
  protected override picks = "rows" as const;
  protected override entrance: Entrance = "sweep";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Radial Gauge", "gauge", { showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [
      { label: "Done", value: Math.round(Math.random() * 20 + 35) },
      { label: "In review", value: Math.round(Math.random() * 8 + 12) },
      { label: "Blocked", value: Math.round(Math.random() * 5 + 5) },
    ];
  }

  override addData(): void {
    const row = this.data[0];
    if (row) row.value = Math.round(clamp(row.value + (Math.random() - 0.5) * 16, 10, 60));
  }

  private get total(): number {
    return this.rows().reduce((sum, row) => sum + Math.max(0, Number(row.value) || 0), 0);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `${this.fmt(item.value)} — ${this.percent(item.value)}`, color: this.tone(item).a }];
  }

  private list(): { name: string; value: string; color: string }[] {
    return this.rows().map((row) => ({
      name: row.label,
      value: this.short(row.value),
      color: this.tone(row).a,
    }));
  }

  private layout() {
    const { cx, cy, radius: outer, x } = this.roundWithList(this.list());
    const values = this.rows().map((row) => Number(row.value) || 0);
    const capacity = Math.max(this.full, this.total);
    return {
      cx,
      cy,
      x,
      outer,
      inner: Math.round(outer * (1 - (this.css.donutThickness || 0.24))),
      spans: layoutArcs(values, { capacity }),
    };
  }

  override updateHover(): void {
    this.hoverIdx = -1;
    const { cx, cy, outer, inner, spans } = this.layout();
    const dx = this.mx - cx;
    const dy = this.my - cy;
    const reach = Math.hypot(dx, dy);
    if (reach < inner || reach > outer + 4) return;
    const angle = Math.atan2(dy, dx);
    this.hoverIdx = spans.find((span) => angleInSpan(angle, span.a0, span.a1))?.index ?? -1;
  }

  override render(): void {
    const { ctx } = this;
    const rows = this.rows();
    ctx.clearRect(0, 0, this.w, this.h);
    const { cx, cy, x, outer, inner, spans } = this.layout();
    ctx.beginPath();
    ctx.arc(cx, cy, outer, 0, Math.PI * 2);
    ctx.arc(cx, cy, inner, 0, Math.PI * 2, true);
    ctx.fillStyle = this.track;
    ctx.fill();
    for (const span of spans) {
      if (this.focus(span.index) === 0) continue;
      ctx.globalAlpha = this.focus(span.index);
      fillWedge(ctx, cx, cy, inner, outer, span.a0, span.a1, this.tone(rows[span.index]).a, this.css.gap);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.fillStyle = this.theme.fg;
    ctx.textBaseline = "alphabetic";
    ctx.font = this.textFont(700, Math.min(34, Math.max(12, Math.round(inner * 0.48))));
    ctx.fillText(this.short(this.total), cx, cy + 7);
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.fillText(this.cut(this.options.caption ?? `of ${this.short(this.full)}`, inner * 1.6), cx, cy + 24);
    this.sideList(x, cy, this.list());
  }
}
