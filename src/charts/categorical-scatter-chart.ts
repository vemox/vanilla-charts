import { ChartBase, type ChartOptions, type Entrance, REACH, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

/** Single values spread across categories. Rows: `{ category, value }`. */
export class CategoricalScatterChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Categorical Scatter", "catscatter", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.labelMode = "slot";
    this.yField = "value";
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (const category of ["Q1", "Q2", "Q3", "Q4"])
      for (let i = 0; i < 14; i++) this.data.push({ category, value: Math.random() * 70 + 15 });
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
      const jitter = ((i * 53) % 100) / 100 - 0.5;
      const x = PAD.left + d.cat * slot + slot / 2 + jitter * slot * 0.5;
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

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.yScale();
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const cats = this.cats;
    const n = cats.length;
    const slot = w / n;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const col = this.tone(d);
      const jitter = ((i * 53) % 100) / 100 - 0.5;
      const x = PAD.left + d.cat * slot + slot / 2 + jitter * slot * 0.5;
      const y = PAD.top + h - axis.at(d.value) * h;
      ctx.globalAlpha = this.focus(i);
      this.dot(x, y, 4, col.a, 1);
      ctx.globalAlpha = 1;
    }
    this.drawXLabels(PAD.left, PAD.top + h, w, cats);
  }
}
