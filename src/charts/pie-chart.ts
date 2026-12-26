import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  angleInSpan,
  fillWedge,
  largestRemainder,
  layoutArcs,
} from "../core.ts";

type Row = Record<string, any>;

/** A few parts of one whole. Rows: `{ label, value }`. */
export class PieChart extends ChartBase<Row> {
  protected override picks = "rows" as const;
  protected override entrance: Entrance = "sweep";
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

  /** The shares are rounded so they add up to 100. */
  private list(): { name: string; value: string; color: string }[] {
    const rows = this.rows();
    const parts = largestRemainder(
      rows.map((row) => row.value),
      100,
    );
    return rows.map((row, i) => ({ name: row.label, value: `${parts[i]}%`, color: this.tone(row).a }));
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
    return this.roundWithList(this.list());
  }

  override updateHover(): void {
    const data = this.rows();

    const G = this.pieGeom();
    const cx = G.cx,
      cy = G.cy;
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
    const spans = layoutArcs(data.map((d: Row) => d.value));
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
      cy = G.cy;
    const rOuter = G.radius;
    const spans = layoutArcs(data.map((d: Row) => d.value));
    if (!spans.length) {
      this.drawEmpty();
      return;
    }
    for (const span of spans) {
      if (this.focus(span.index) === 0) continue;
      ctx.globalAlpha = this.focus(span.index);
      fillWedge(ctx, cx, cy, 0, rOuter, span.a0, span.a1, this.tone(data[span.index]).a, this.css.gap);
    }
    ctx.globalAlpha = 1;
    this.sideList(G.x, cy, this.list());
  }
}
