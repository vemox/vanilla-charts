import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  angleInSpan,
  fillWedge,
  hair,
  largestRemainder,
  layoutArcs,
  maxOf,
} from "../core.ts";

type Row = Record<string, any>;

/** Share as radius, in equal angles. Rows: `{ label, value }`. */
export class RoseChart extends ChartBase<Row> {
  protected override picks = "rows" as const;
  protected override entrance: Entrance = "sweep";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Distribution Rose", "rose", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [
      ["Search", 40],
      ["Direct", 30],
      ["Social", 15],
      ["Email", 10],
      ["Referral", 3],
      ["Print", 2],
    ].map(([label, value]) => ({ label, value }));
  }

  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), pct: Math.max(0, Number(row.value) || 0) };
  }

  /** Every wedge has the same angle. The radius carries the value. */
  private list(): { name: string; value: string; color: string }[] {
    const rows = this.rows();
    const parts = largestRemainder(
      rows.map((row) => row.pct),
      100,
    );
    return rows.map((row, i) => ({ name: row.label, value: `${parts[i]}%`, color: this.tone(row).a }));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.pct), color: this.tone(item).a }];
  }

  private layout() {
    const { cx, cy, radius, x } = this.roundWithList(this.list());
    return { cx, cy, x, rMax: radius, rInner: Math.round(radius * 0.22) };
  }

  override updateHover(): void {
    const data = this.rows();

    const L = this.layout();
    if (!this.data.length) {
      this.hoverIdx = -1;
      return;
    }
    const dx = this.mx - L.cx,
      dy = this.my - L.cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < L.rInner) {
      this.hoverIdx = -1;
      return;
    }
    const ang = Math.atan2(dy, dx);
    const spans = layoutArcs(this.data.map(() => 1));
    const maxPct = maxOf(data.map((d: Row) => d.pct)) || 1;
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      if (!angleInSpan(ang, span.a0, span.a1)) continue;
      const r = L.rInner + (data[span.index].pct / maxPct) * (L.rMax - L.rInner);
      this.hoverIdx = dist <= r + 6 ? span.index : -1;
      return;
    }
    this.hoverIdx = -1;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const L = this.layout();
    const n = this.data.length;
    if (!n) {
      this.drawEmpty();
      return;
    }
    const maxPct = maxOf(data.map((d: Row) => d.pct)) || 1;
    const spans = layoutArcs(this.data.map(() => 1));
    for (const share of [0.5, 1]) {
      ctx.beginPath();
      ctx.arc(L.cx, L.cy, L.rInner + share * (L.rMax - L.rInner) - 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = this.theme.grid;
      ctx.lineWidth = hair(this.gridWidth);
      ctx.stroke();
    }
    for (const span of spans) {
      const d = data[span.index];
      const r = L.rInner + (d.pct / maxPct) * (L.rMax - L.rInner);
      if (this.focus(span.index) === 0) continue;
      ctx.globalAlpha = this.focus(span.index);
      fillWedge(ctx, L.cx, L.cy, L.rInner, r, span.a0, span.a1, this.tone(d).a, this.css.gap);
    }
    ctx.globalAlpha = 1;
    this.sideList(L.x, L.cy, this.list());
  }
}
