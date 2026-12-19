import {
  ChartBase,
  largestRemainder,
  layoutArcs,
  arcGap,
  angleInSpan,
  fillWedge,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class PieChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Pie Chart", "pie", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = ["Search", "Direct", "Social", "Email", "Referral"].map((label) => ({
      label,
      value: Math.round(Math.random() * 200 + 60),
    }));
  }

  /** "Search — 34%". The shares are rounded so they add up to 100. */
  private labels(): string[] {
    const rows = this.rows();
    const parts = largestRemainder(
      rows.map((row) => row.value),
      100,
    );
    return rows.map((row, i) => `${row.label} — ${parts[i]}%`);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const total = this.rows().reduce((sum, row) => sum + Math.max(0, row.value || 0), 0) || 1;
    return [
      {
        label: `${this.fmt(item.value)} — ${Math.round((item.value / total) * 100)}%`,
        color: this.tone(item).a,
      },
    ];
  }

  private pieGeom() {
    const r = Math.max(12, Math.min(this.w, this.h) / 2 - 20);
    return this.besideLabels(this.labels(), this.textFont(700, 11), this.w * 0.38, this.w * 0.72, r);
  }

  override updateHover(): void {
    const data = this.rows();

    const G = this.pieGeom();
    const cx = G.cx,
      cy = this.h / 2 + 4;
    const dx = this.mx - cx,
      dy = this.my - cy;
    const dist = Math.hypot(dx, dy);
    const rOuter = G.radius;
    if (dist > rOuter) {
      this.hoverIdx = -1;
      return;
    }
    let ang = Math.atan2(dy, dx);
    if (ang < -Math.PI / 2) ang += Math.PI * 2;
    const spans = layoutArcs(
      data.map((d: Row) => d.value),
      { gap: arcGap(rOuter, 1.6) },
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
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const G = this.pieGeom();
    const cx = G.cx,
      cy = this.h / 2 + 4;
    const rOuter = G.radius;
    const spans = layoutArcs(
      data.map((d: Row) => d.value),
      { gap: arcGap(rOuter, 1.6) },
    );
    if (!spans.length) {
      this.drawEmpty();
      return;
    }
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      const d = data[span.index];
      const hov = span.index === this.hoverIdx;
      const col = this.tone(d);
      const grad = ctx.createLinearGradient(cx - rOuter, cy - rOuter, cx + rOuter, cy + rOuter);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      fillWedge(ctx, cx, cy, 0, rOuter, span.a0, span.a1, grad);
      if (hov) fillWedge(ctx, cx, cy, 0, rOuter, span.a0, span.a1, this.highlight);
    }
    const labels = this.labels();
    const lx = G.x,
      ly = this.h / 2 - (this.data.length * 20) / 2 + 8;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let j = 0; j < this.data.length; j++) {
      const col2 = this.tone(data[j]);
      ctx.fillStyle = col2.a;
      ctx.font = this.textFont(700, 11);
      ctx.fillText(this.cut(labels[j], this.w - lx - 4, ctx.font), lx, ly + j * 20);
    }
  }
}
