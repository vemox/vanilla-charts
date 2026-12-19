import {
  measureText,
  ChartBase,
  Engine,
  angleInSpan,
  arcGap,
  clamp,
  fillWedge,
  layoutArcs,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

/** One arc per row on a full circle of `max` (default 100). The center shows the sum. */
export class GaugeChart extends ChartBase<Row> {
  private shown: number | null = null;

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

  override tick(): void {
    const total = this.total;
    if (this.shown == null || Engine.reducedMotion) this.shown = total;
    if (this.shown === total) {
      this.simActive = false;
      return;
    }
    this.shown += (total - this.shown) * 0.14;
    if (Math.abs(this.shown - total) < this.full * 0.002) this.shown = total;
    this.dirty = true;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `${this.fmt(item.value)} — ${this.percent(item.value)}`, color: this.tone(item).a }];
  }

  private layout() {
    const widest = this.rows().reduce(
      (m, row) => Math.max(m, measureText(this.ctx, this.font, row.label)),
      0,
    );
    const outer = Math.max(12, Math.min(this.h / 2 - 30, this.w / 2 - Math.min(widest, this.w * 0.2) - 18));
    const inner = outer * 0.72;
    const values = this.rows().map((row) => Number(row.value) || 0);
    const capacity = Math.max(this.full, this.total);
    return { outer, inner, spans: layoutArcs(values, { capacity, gap: arcGap((outer + inner) / 2, 1.75) }) };
  }

  override updateHover(): void {
    this.hoverIdx = -1;
    const { outer, inner, spans } = this.layout();
    const dx = this.mx - this.w / 2;
    const dy = this.my - this.h / 2;
    const reach = Math.hypot(dx, dy);
    if (reach < inner || reach > outer + 4) return;
    const angle = Math.atan2(dy, dx);
    this.hoverIdx = spans.find((span) => angleInSpan(angle, span.a0, span.a1))?.index ?? -1;
  }

  override render(): void {
    const { ctx } = this;
    const rows = this.rows();
    const cx = this.w / 2;
    const cy = this.h / 2;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.shown == null) this.shown = this.total;
    if (this.shown !== this.total) this.simActive = true;
    const { outer, inner, spans } = this.layout();
    ctx.beginPath();
    ctx.arc(cx, cy, outer, 0, Math.PI * 2);
    ctx.arc(cx, cy, inner, 0, Math.PI * 2, true);
    ctx.fillStyle = this.track;
    ctx.fill();
    ctx.textBaseline = "middle";
    for (const span of spans) {
      const row = rows[span.index];
      const hot = span.index === this.hoverIdx;
      fillWedge(ctx, cx, cy, inner, hot ? outer + 3 : outer, span.a0, span.a1, this.tone(row).a);
      const mid = (span.a0 + span.a1) / 2;
      const x = cx + Math.cos(mid) * (outer + 12);
      const y = cy + Math.sin(mid) * (outer + 12);
      const right = Math.cos(mid) >= 0;
      const room = right ? this.w - x - 4 : x - 4;
      ctx.textAlign = right ? "left" : "right";
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(700, 12);
      ctx.fillText(this.short(row.value), x, y - 7);
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.font;
      ctx.fillText(this.cut(row.label, room), x, y + 7);
    }
    ctx.textAlign = "center";
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(800, Math.min(30, Math.max(12, inner * 0.5)));
    const whole = this.total % 1 === 0;
    ctx.fillText(this.short(whole ? Math.round(this.shown) : this.shown), cx, cy - 4);
    ctx.fillStyle = this.theme.muted;
    const font = this.textFont(600, 11);
    ctx.font = font;
    ctx.fillText(
      this.cut(this.options.caption ?? `of ${this.short(this.full)}`, inner * 1.6, font),
      cx,
      cy + 17,
    );
  }
}
