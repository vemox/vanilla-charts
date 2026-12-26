import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  angleInSpan,
  fillWedge,
  layoutArcs,
  sumOf,
} from "../core.ts";

type Row = Record<string, any>;

/** Parts of a whole, with the total in the middle. Rows: `{ label, value }`. */
export class DonutChart extends ChartBase<Row> {
  protected override picks = "rows" as const;
  protected override entrance: Entrance = "sweep";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Donut Chart", "donut", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    const names = ["Product", "Services", "Licenses", "Support"];
    this.data = names.map((label) => ({ label, value: Math.round(Math.random() * 250 + 120) }));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const total = this.total();
    return [
      {
        label: this.fmt(item.value) + " — " + Math.round((item.value / total) * 100) + "%",
        color: this.tone(item).a,
      },
    ];
  }

  private total(): number {
    return sumOf(this.rows().map((row) => Math.max(0, row.value)));
  }

  private list(): { name: string; value: string; color: string }[] {
    return this.rows().map((row) => ({
      name: row.label,
      value: this.short(row.value),
      color: this.tone(row).a,
    }));
  }

  private donutGeom() {
    const G = this.roundWithList(this.list());
    return { ...G, rOuter: G.radius, rInner: Math.round(G.radius * (1 - (this.css.donutThickness || 0.36))) };
  }

  override updateHover(): void {
    const data = this.rows();

    const G = this.donutGeom();
    const dx = this.mx - G.cx,
      dy = this.my - G.cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < G.rInner || dist > G.rOuter) {
      this.hoverIdx = -1;
      return;
    }
    const ang = Math.atan2(dy, dx);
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
    const G = this.donutGeom();
    const cx = G.cx,
      cy = G.cy,
      rOuter = G.rOuter,
      rInner = G.rInner;
    const total = this.total();
    const spans = layoutArcs(data.map((d: Row) => d.value));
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
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    if (rInner >= 28) {
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(700, Math.min(28, Math.round(rInner * 0.44)));
      ctx.fillText(this.short(total), cx, cy + 5);
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.font;
      ctx.fillText(this.cut(this.options.caption ?? "Total", rInner * 1.5), cx, cy + 21);
    }
    this.sideList(G.x, cy, this.list());
  }
}
