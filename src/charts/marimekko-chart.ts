import { sumOf, ChartBase, rgba, fillStackedColumn, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class MarimekkoChart extends ChartBase<Row> {
  private _hitSeg = -1;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Marimekko Chart", "marimekko", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = ["North", "South", "East", "West"].map((label) => {
      const size = Math.random() * 2 + 1;
      return { label, values: [40, 25, 18].map((base) => Math.round((base + Math.random() * 20) * size)) };
    });
  }

  /** Column width is the row's `width`, or the sum of its `values`. */
  override shape(row: Row, index: number): Row {
    const segs = (Array.isArray(row.values) ? row.values : []).map((v: unknown, idx: number) => ({
      value: Math.max(0, Number(v) || 0),
      idx,
    }));
    const total = sumOf(segs.map((seg: Row) => seg.value));
    return { ...super.shape(row, index), segs, total, width: Math.max(0, Number(row.width ?? total) || 0) };
  }

  override onLeave(): void {
    this._hitSeg = -1;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const data = this.rows();

    if (this.hoverIdx < 0 || this._hitSeg < 0) return [];
    const grp = data[this.hoverIdx];
    const seg = grp.segs[this._hitSeg];
    return [
      { label: `${this.series[seg.idx]}: ${this.fmt(seg.value)}`, color: this.tone(seg).a },
      { label: `${Math.round((seg.value / (grp.total || 1)) * 100)}% of ${grp.label}` },
    ];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const totalW = data.reduce((a, b) => a + b.width, 0) || 1;
    const colGap = this.data.length > 1 ? Math.min(8, Math.max(2, w * 0.012)) : 0;
    const usable = w - colGap * Math.max(0, this.data.length - 1);
    let x = PAD.left;
    this.hoverIdx = -1;
    this._hitSeg = -1;
    for (let g = 0; g < this.data.length; g++) {
      const grp = data[g];
      const gw = (grp.width / totalW) * usable;
      if (this.mx >= x && this.mx <= x + gw) {
        let y = PAD.top + h;
        for (let s = grp.segs.length - 1; s >= 0; s--) {
          const sh = (grp.segs[s].value / grp.total) * h;
          const top = y - sh;
          if (this.my >= top && this.my <= y) {
            this.hoverIdx = g;
            this._hitSeg = s;
            break;
          }
          y = top;
        }
        break;
      }
      x += gw + colGap;
    }
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const totalW = data.reduce((a, b) => a + b.width, 0) || 1;
    const colGap = this.data.length > 1 ? Math.min(8, Math.max(2, w * 0.012)) : 0;
    const usable = w - colGap * Math.max(0, this.data.length - 1);
    let x = PAD.left;
    for (let g = 0; g < this.data.length; g++) {
      const grp = data[g];
      const gw = (grp.width / totalW) * usable;
      const pieces = [];
      for (let s = grp.segs.length - 1; s >= 0; s--) {
        const seg = grp.segs[s];
        const col = this.tone(seg);
        const hot = this.hoverIdx === g && this._hitSeg === s;
        pieces.push({ size: (seg.value / (grp.total || 1)) * h, fillStyle: hot ? col.a : rgba(col.a, 0.9) });
      }
      fillStackedColumn(ctx, x, PAD.top + h, Math.max(gw, 1), pieces, this.barRadius * 0.75);
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      if (gw > 18) ctx.fillText(this.cut(grp.label, gw), x + gw / 2, PAD.top + h + 6);
      x += gw + colGap;
    }
  }
}
