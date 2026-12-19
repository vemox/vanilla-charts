import {
  ChartBase,
  layoutArcs,
  arcGap,
  angleInSpan,
  fillWedge,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class SemicircleDonutChart extends ChartBase<Row> {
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

  override updateHover(): void {
    const data = this.rows();

    const cx = this.w / 2,
      cy = this.h * 0.8;
    const dx = this.mx - cx,
      dy = this.my - cy;
    const dist = Math.hypot(dx, dy);
    const rOuter = Math.min(this.w / 2, this.h * 0.78) - 8,
      rInner = rOuter * 0.6;
    if (dy > 6 || dist < rInner || dist > rOuter + 4) {
      this.hoverIdx = -1;
      return;
    }
    const ang = Math.atan2(dy, dx);
    const spans = layoutArcs(
      data.map((d: Row) => d.value),
      { start: Math.PI, span: Math.PI, gap: arcGap(rOuter, 1.5) },
    );
    for (let i = 0; i < spans.length; i++) {
      if (angleInSpan(ang, spans[i].a0, spans[i].a1)) {
        this.hoverIdx = spans[i].index;
        return;
      }
    }
    this.hoverIdx = -1;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const cx = this.w / 2,
      cy = this.h * 0.8;
    const rOuter = Math.min(this.w / 2, this.h * 0.78) - 8,
      rInner = rOuter * 0.6;
    const total = data.reduce((a, b) => a + (b.value > 0 ? b.value : 0), 0);
    const spans = layoutArcs(
      data.map((d: Row) => d.value),
      { start: Math.PI, span: Math.PI, gap: arcGap(rOuter, 1.5) },
    );
    if (!spans.length || !(total > 0)) {
      this.drawEmpty();
      return;
    }
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      const d = data[span.index];
      const hov = span.index === this.hoverIdx;
      const col = this.tone(d);
      const r = hov ? rOuter + 3 : rOuter;
      const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      fillWedge(ctx, cx, cy, rInner, r, span.a0, span.a1, grad);
    }
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(800, 22);
    ctx.textAlign = "center";
    ctx.fillText(this.short(total), cx, cy - 6);
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.textFont(600, 11);
    ctx.fillText(this.options.caption ?? "Total", cx, cy + 12);
  }
}
