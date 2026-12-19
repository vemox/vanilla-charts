import { maxOf, ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class BubbleChart extends ChartBase<Row> {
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

  /** Bubble area follows `size`. The largest bubble is a seventh of the plot height across. */
  private radius(): (d: Row) => number {
    const most = maxOf(this.rows().map((d) => d.size)) || 1;
    const reach = Math.max(6, Math.min(20, this.h / 14));
    return (d) => Math.max(2, Math.sqrt(d.size / most) * reach);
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
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const ax = this.xScale(),
      ay = this.yScale(),
      radius = this.radius();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const r = radius(d);
      const x = PAD.left + ax.at(d.x) * w;
      const y = PAD.top + h - ay.at(d.y) * h;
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
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const ax = this.xScale(),
      ay = this.yScale(),
      radius = this.radius();
    this.drawYAxis(PAD.left, PAD.top, w, h, ay);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const r = radius(d);
      const x = PAD.left + ax.at(d.x) * w;
      const y = PAD.top + h - ay.at(d.y) * h;
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      ctx.beginPath();
      ctx.arc(x, y, hov ? r * 1.15 : r, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col.a, hov ? 0.85 : 0.55);
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = rgba(col.a, 0.9);
      ctx.stroke();
    }
    this.drawXAxis(PAD.left, PAD.top + h, w, ax);
  }
}
