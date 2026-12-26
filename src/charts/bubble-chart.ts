import { ChartBase, type ChartOptions, type TooltipRow, maxOf } from "../core.ts";

type Row = Record<string, any>;

/** Two values by position, a third by size. Rows: `{ x, y, size, group, label }`. */
export class BubbleChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  private nextN = 0;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Bubble Chart", "bubble", { maxPts: 26, showStats: false, ...options });

    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 22; i++) this.addData();
  }

  override addData(): void {
    const n = this.nextN++;
    this.data.push({
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 80 + 10,
      group: "Group " + "ABC"[n % 3],
      label: `Item ${n + 1}`,
    });
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override shape(row: Row, index: number): Row {
    const group = row.group ?? row.series;
    const idx = group == null ? 0 : this.place("group", group, this.options.series);
    return {
      ...super.shape(row, index),
      idx,
      size: Math.max(0, Number(row.size ?? row.r ?? row.value ?? 1)),
    };
  }

  override legendNames(): string[] {
    const names = this.names("group");
    return names.length > 1 || this.options.series ? names : [];
  }

  protected override seriesOf(index: number): number {
    return this.rows()[index]?.idx ?? -1;
  }

  /** Bubble area follows `size`. The largest bubble is a seventh of the plot height across. */
  private radius(): (d: Row) => number {
    const most = maxOf(this.rows().map((d) => d.size)) || 1;
    return (d) => Math.max(2, Math.sqrt(d.size / most) * this.reach);
  }

  /** Largest radius. The axes end this far inside the plot, so no bubble covers a label. */
  private get reach(): number {
    return Math.max(6, Math.min(20, Math.round(this.h / 14)));
  }

  private plot(): { x: (v: number) => number; y: (v: number) => number; box: number[] } {
    const { reach, pad } = this;
    const left = pad.left + reach;
    const top = pad.top + reach;
    const w = Math.max(1, this.w - pad.right - reach - left);
    const h = Math.max(1, this.h - pad.bottom - reach - top);
    const ax = this.xScale();
    const ay = this.yScale();
    return { x: (v) => left + ax.at(v) * w, y: (v) => top + h - ay.at(v) * h, box: [left, top, w, h] };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: `X ${this.fmt(item.x)}, Y ${this.fmt(item.y)}`, color: this.tone(item).a },
      { label: `Size ${this.fmt(item.size)}` },
    ];
  }

  override statValues(): number[] {
    const data = this.rows();
    return data.map((d: Row) => d.size);
  }

  override updateHover(): void {
    const data = this.rows();
    const plot = this.plot();
    const radius = this.radius();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const r = radius(d);
      const x = plot.x(d.x);
      const y = plot.y(d.y);
      const dist = Math.hypot(this.mx - x, this.my - y);
      if (dist < r + 3 && dist < bestD) {
        bestD = dist;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const { reach, pad } = this;
    const plot = this.plot();
    const [left, top, w, h] = plot.box;
    const radius = this.radius();
    this.drawYAxis(pad.left, top, w + reach * 2, h, this.yScale());
    // Small bubbles go on top of large ones.
    const order = data.map((_, i) => i).sort((a, b) => data[b].size - data[a].size);
    const draw = (i: number) => {
      const x = plot.x(data[i].x);
      const y = plot.y(data[i].y);
      if (!Number.isFinite(x + y)) return;
      const s = data[i].idx;
      const color = this.tone(data[i]).a;
      ctx.globalAlpha = this.focus(i);
      ctx.beginPath();
      ctx.arc(x, y, radius(data[i]), 0, Math.PI * 2);
      ctx.fillStyle = this.wash(color, 0.5 * this.strength(s));
      ctx.fill();
      ctx.lineWidth = this.css.outlineWidth;
      ctx.strokeStyle = this.pale(color, s);
      ctx.stroke();
    };
    this.inOrder(
      order.length,
      (at) => draw(order[at]),
      (at) => data[order[at]].idx,
    );
    ctx.globalAlpha = 1;
    this.drawXAxis(left, this.h - pad.bottom, w, this.xScale());
  }
}
