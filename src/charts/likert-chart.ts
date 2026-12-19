import {
  sumOf,
  ChartBase,
  PALETTE,
  roundRect,
  fitRadius,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

/** Color slots from disagree to agree: rose, amber, teal, blue, green. */
const SLOTS = [3, 4, 7, 6, 2];

export class LikertChart extends ChartBase<Row> {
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
    return item.pcts.map((p: number, i: number) => ({
      label: `${this.series[i] ?? `Answer ${i + 1}`}: ${this.fmt(item.values[i])} (${Math.round(p)}%)`,
      color: PALETTE[SLOTS[i % SLOTS.length]].a,
    }));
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
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const padSide = 14,
      topPad = 16,
      w = this.w - padSide * 2,
      rowH = (this.h - topPad - 16) / data.length;
    const cx = padSide + w / 2,
      scale = this.halfScale(w / 2);
    const i = Math.floor((this.my - topPad) / rowH);
    if (i < 0 || i >= data.length) return;
    const d = data[i];
    const bh = Math.min(rowH * 0.46, 22);
    const y = topPad + i * rowH + (rowH - bh) * 0.55;
    if (this.my < y - 2 || this.my > y + bh + 2) return;
    const left = cx - this.before(d.pcts) * scale;
    let totalW = 0;
    for (let p = 0; p < d.pcts.length; p++) totalW += Math.max(0, d.pcts[p]) * scale;
    if (this.mx >= left - 2 && this.mx <= left + totalW + 2) this.hoverIdx = i;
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
    const rowH = (this.h - topPad - 16) / this.data.length;
    const cx = padSide + w / 2;
    const scale = this.halfScale(w / 2);
    for (let r = 0; r < this.data.length; r++) {
      const d = data[r];
      const hov = r === this.hoverIdx;
      const bh = Math.min(rowH * 0.46, 22);
      const y = topPad + r * rowH + (rowH - bh) * 0.55;
      const left = cx - this.before(d.pcts) * scale;
      let totalW = 0;
      for (let p = 0; p < d.pcts.length; p++) totalW += Math.max(0, d.pcts[p]) * scale;
      ctx.save();
      roundRect(ctx, left, y, totalW, bh, fitRadius(totalW, bh, this.barRadius));
      ctx.clip();
      let x = left;
      for (let s = 0; s < d.pcts.length; s++) {
        const bw = Math.max(0, d.pcts[s]) * scale;
        if (!(bw > 0)) continue;
        const bleed = s === 0 ? 0 : 0.75;
        ctx.fillStyle = PALETTE[SLOTS[s % SLOTS.length]].a;
        ctx.fillRect(x - bleed, y, bw + bleed, bh);
        if (hov) {
          ctx.fillStyle = this.highlight;
          ctx.fillRect(x - bleed, y, bw + bleed, bh);
        }
        x += bw;
      }
      ctx.restore();
      ctx.fillStyle = this.theme.bg;
      ctx.fillRect(Math.round(cx), y, 1, bh);
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(this.cut(d.label, w), padSide, y - 2);
    }
  }
}
