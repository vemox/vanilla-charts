import { ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class StripPlotChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Strip Plot", "stripplot", { streamable: false, showStats: false, ...options });
    this.labelMode = "slot";
    this.yField = "value";
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (const category of ["North", "South", "East", "West"])
      for (let i = 0; i < 14; i++) this.data.push({ category, value: Math.random() * 80 + 10 });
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
      const jitter = ((i * 37) % 100) / 100 - 0.5;
      const x = PAD.left + d.cat * slot + slot / 2 + jitter * slot * 0.6;
      const y = PAD.top + h - axis.at(d.value) * h;
      const dist = Math.hypot(this.mx - x, this.my - y);
      if (dist < 7 && dist < bestD) {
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
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const jitter = ((i * 37) % 100) / 100 - 0.5;
      const x = PAD.left + d.cat * slot + slot / 2 + jitter * slot * 0.6;
      const y = PAD.top + h - axis.at(d.value) * h;
      ctx.beginPath();
      ctx.arc(x, y, hov ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col.a, hov ? 1 : 0.65);
      ctx.fill();
    }
    this.drawXLabels(PAD.left, PAD.top + h, w, cats);
  }
}
