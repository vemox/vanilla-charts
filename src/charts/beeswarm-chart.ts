import { ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class BeeswarmChart extends ChartBase<Row> {
  private offsets: number[] = [];
  private laidOut = "";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Beeswarm Chart", "beeswarm", { streamable: false, showStats: false, ...options });
    this.xField = "value";
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 60; i++)
      this.data.push({ value: (Math.random() + Math.random() + Math.random()) * 33 });
  }

  /** Vertical offset per row. Touching dots step away from the center line. */
  private layout(): number[] {
    const data = this.rows();
    const w = this.w - this.pad.left - this.pad.right;
    const axis = this.xScale();
    const reach = this.h / 2 - 30;
    const size = 8;
    const xs = data.map((d) => axis.at(d.value) * w);
    const key = `${reach}:${xs.join()}`;
    if (key === this.laidOut) return this.offsets;
    this.laidOut = key;
    const ys = new Array<number>(data.length).fill(0);
    const order = data.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
    let first = 0;
    order.forEach((i, at) => {
      while (xs[i] - xs[order[first]] > size) first++;
      const near = order.slice(first, at);
      for (let step = 0; step < 400; step++) {
        const y = Math.ceil(step / 2) * 4 * (step % 2 === 0 ? 1 : -1);
        if (Math.abs(y) > reach) break;
        ys[i] = y;
        if (near.every((j) => Math.hypot(xs[i] - xs[j], y - ys[j]) >= size)) break;
      }
    });
    return ys;
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "Value";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item.color ? item : { idx: 0 }).a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right,
      midY = this.h / 2;
    const axis = this.xScale();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const x = PAD.left + axis.at(d.value) * w,
        y = midY + (this.offsets[i] ?? 0);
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
      midY = this.h / 2;
    const axis = this.xScale();
    this.offsets = this.layout();
    this.drawXAxis(PAD.left, this.h - 26, w, axis);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d.color || d._raw.idx != null ? d : { idx: 0 });
      const x = PAD.left + axis.at(d.value) * w,
        y = midY + (this.offsets[i] ?? 0);
      ctx.beginPath();
      ctx.arc(x, y, hov ? 7 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col.a, hov ? 1 : 0.75);
      ctx.fill();
    }
  }
}
