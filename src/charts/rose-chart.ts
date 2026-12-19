import {
  largestRemainder,
  ChartBase,
  rgba,
  maxOf,
  layoutArcs,
  arcGap,
  angleInSpan,
  fillWedge,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class RoseChart extends ChartBase<Row> {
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

  /** "40% — Search". Every wedge has the same angle; the radius carries the value. */
  private labels(): string[] {
    const rows = this.rows();
    const parts = largestRemainder(
      rows.map((row) => row.pct),
      100,
    );
    return rows.map((row, i) => `${parts[i]}% — ${row.label}`);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.pct), color: this.tone(item).a }];
  }

  private layout() {
    const ctx = this.ctx,
      n = this.data.length;
    const fontPx = this.w < 340 ? 10.5 : 12;
    ctx.save();
    ctx.font = "700 " + fontPx + "px " + this.theme.fontFamily;
    const labels = this.labels();
    let maxLabelW = 0;
    for (let k = 0; k < n; k++) maxLabelW = Math.max(maxLabelW, ctx.measureText(labels[k]).width);
    ctx.restore();
    maxLabelW = Math.min(maxLabelW, this.w * 0.5);
    const legendX = this.w - maxLabelW - 8;
    const regionW = Math.max(40, legendX - 10);
    const rMax = Math.max(12, Math.min(this.h / 2 - 20, regionW / 2 - 2));
    return {
      cx: regionW / 2,
      cy: this.h / 2 + 4,
      rMax: rMax,
      rInner: rMax * 0.32,
      legendX: legendX,
      fontPx: fontPx,
      rowH: fontPx < 12 ? 20 : 22,
    };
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
    const spans = layoutArcs(
      this.data.map(() => 1),
      { gap: arcGap(L.rMax, 1.75) },
    );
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
    const spans = layoutArcs(
      this.data.map(() => 1),
      { gap: arcGap(L.rMax, 1.75) },
    );
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      const d = data[span.index];
      const r = L.rInner + (d.pct / maxPct) * (L.rMax - L.rInner);
      const hov = span.index === this.hoverIdx;
      const col = this.tone(d);
      const grad = ctx.createRadialGradient(L.cx, L.cy, L.rInner, L.cx, L.cy, Math.max(r, L.rInner + 1));
      grad.addColorStop(0, rgba(col.a, 0.9));
      grad.addColorStop(1, col.b);
      fillWedge(ctx, L.cx, L.cy, L.rInner, hov ? r + 3 : r, span.a0, span.a1, grad);
    }
    const top = this.h / 2 - (n * L.rowH) / 2 + L.rowH / 2;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "700 " + L.fontPx + "px " + this.theme.fontFamily;
    const labels = this.labels();
    for (let j = 0; j < n; j++) {
      ctx.fillStyle = this.tone(data[j]).a;
      ctx.fillText(this.cut(labels[j], this.w - L.legendX - 4, ctx.font), L.legendX, top + j * L.rowH);
    }
  }
}
