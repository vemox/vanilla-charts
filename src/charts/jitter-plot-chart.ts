import { ChartBase, type ChartOptions, type Entrance, REACH, type TooltipRow, hair } from "../core.ts";

type Row = Record<string, any>;

/** Sideways offset in ±0.5. It depends only on the row index, so a redraw does not move dots. */
function spread(index: number): number {
  return ((index * 0.6180339887) % 1) - 0.5;
}

/** Grouped values, spread sideways so none hide. Rows: `{ category, value }`. */
export class JitterPlotChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Jitter Plot", "jitterplot", { streamable: false, showStats: false, ...options });
    this.yField = "value";
    this.start();
  }

  override initData(): void {
    this.data = [];
    ["Low", "Medium", "High"].forEach((category, c) => {
      for (let i = 0; i < 24; i++) this.data.push({ category, value: Math.random() * 50 + c * 20 + 5 });
    });
  }

  override shape(row: Row, index: number): Row {
    const cat = this.place("category", row.category ?? row.cat, this.options.categories);
    return { ...super.shape(row, index), cat, idx: cat };
  }

  get cats(): string[] {
    return this.names("category");
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const n = this.cats.length;
    const slot = w / n;
    const axis = this.yScale();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const x = PAD.left + d.cat * slot + slot / 2 + spread(i) * slot * 0.7;
      const y = PAD.top + h - axis.at(d.value) * h;
      const dist = Math.hypot(this.mx - x, this.my - y);
      if (dist < REACH && dist < bestD) {
        bestD = dist;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const cats = this.cats;
    const n = cats.length;
    const slot = w / n;
    const axis = this.yScale();
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    ctx.lineWidth = hair(this.gridWidth);
    for (let c = 1; c < n; c++) {
      this.rule(PAD.left + c * slot, PAD.top, PAD.left + c * slot, PAD.top + h, this.theme.grid);
    }
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let c2 = 0; c2 < n; c2++)
      ctx.fillText(this.cut(cats[c2], slot - 6), PAD.left + c2 * slot + slot / 2, PAD.top + h + 8);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const col = this.tone(d);
      const x = PAD.left + d.cat * slot + slot / 2 + spread(i) * slot * 0.7;
      const y = PAD.top + h - axis.at(d.value) * h;
      ctx.globalAlpha = this.focus(i);
      this.dot(x, y, 4, col.a, 1);
      ctx.globalAlpha = 1;
    }
  }
}
