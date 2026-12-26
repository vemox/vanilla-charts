import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  fillStackedRow,
  fitRadius,
  roundRect,
  slotAt,
  sumOf,
} from "../core.ts";

type Row = Record<string, any>;

/** Color slots from disagree to agree: rose, amber, teal, blue, green. */
const SLOTS = [3, 4, -1, 6, 2];

/** Survey answers centered on neutral. Rows: `{ label, values }`. */
export class LikertChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Likert Scale Chart", "likertchart", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.nameSeries(["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"], SLOTS);
    this.start();
  }

  override initData(): void {
    const questions = ["Ease of use", "Value for money", "Support quality", "Would recommend"];
    this.data = questions.map((label) => ({
      label,
      values: [6, 12, 18, 30, 22].map((base) => Math.round(base + Math.random() * 16)),
    }));
  }

  /** Answer counts in scale order. They are drawn as shares, so rows may differ in size. */
  override shape(row: Row, index: number): Row {
    const counts = (Array.isArray(row.values) ? row.values : []).map((v: unknown) =>
      Math.max(0, Number(v) || 0),
    );
    const total = sumOf(counts) || 1;
    return { ...super.shape(row, index), pcts: counts.map((v: number) => (v / total) * 100) };
  }

  /** Percent left of the center line. The middle answer is split. */
  private before(pcts: readonly number[]): number {
    const mid = (pcts.length - 1) / 2;
    return pcts.reduce((sum, p, i) => sum + (i < mid ? p : i === mid ? p / 2 : 0), 0);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const rows = item.pcts.map((p: number, i: number) => ({
      label: `${this.series[i] ?? `Answer ${i + 1}`}: ${this.fmt(item.values[i])} (${Math.round(p)}%)`,
      color: this.shade(i),
    }));
    return this.unhidden(rows);
  }

  /** Percent to pixels. Rows share one scale, and the widest half still fits. */
  private halfScale(half: number) {
    const data = this.rows();
    let most = 50;
    for (let i = 0; i < data.length; i++) {
      const left = this.before(data[i].pcts);
      most = Math.max(most, left, 100 - left);
    }
    return half / most;
  }

  override updateHover(): void {
    const { shown, size } = this.list();
    this.hoverIdx = slotAt(this.my, 16, shown * size, shown);
  }

  private list(): { shown: number; size: number } {
    return this.fitRows(26, this.data.length, this.h - 32);
  }

  /** Disagree to agree. The middle answer is gray: it has no direction. */
  private shade(s: number): string {
    const slot = SLOTS[s % SLOTS.length];
    return slot < 0 ? this.theme.faint : PALETTE[slot].a;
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
    const padSide = 14;
    const topPad = 16;
    const w = this.w - padSide * 2;
    const { shown, size: rowH } = this.list();
    this.drawMore(data.length - shown, padSide, topPad + shown * rowH + 9);
    const cx = padSide + w / 2;
    const scale = this.halfScale(w / 2);
    for (let r = 0; r < shown; r++) {
      const d = data[r];
      const bh = Math.min(rowH * 0.46, 22);
      const y = topPad + r * rowH + (rowH - bh) * 0.55;
      const left = cx - this.before(d.pcts) * scale;
      let totalW = 0;
      for (let p = 0; p < d.pcts.length; p++) totalW += Math.max(0, d.pcts[p]) * scale;
      ctx.globalAlpha = this.focus(r);
      const pieces = d.pcts.map((pct: number, s: number) => ({
        size: Math.max(0, pct) * scale,
        fillStyle: this.strength(s) > 0 ? this.pale(this.shade(s), s) : "",
      }));
      const radius = fitRadius(totalW, bh, this.barRadius);
      ctx.save();
      roundRect(ctx, left, y, totalW, bh, radius);
      ctx.clip();
      fillStackedRow(ctx, y, left, bh, pieces, 0);
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(this.cut(d.label, w), padSide, y - 2);
    }
  }
}
