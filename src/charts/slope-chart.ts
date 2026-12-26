import { ChartBase, type ChartOptions, type Entrance, REACH, type TooltipRow, clamp } from "../core.ts";

type Row = Record<string, any>;

/** Change between two points in time, item by item. Rows: `{ label, values }`. */
export class SlopeChart extends ChartBase<Row> {
  protected override morphs = false;
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Slope Chart", "slope", { streamable: false, showStats: false, ...options });
    this.nameSeries(["Before", "After"]);
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 6 }, (_, i) => ({
      label: "Item " + (i + 1),
      values: [Math.round(Math.random() * 80 + 10), Math.round(Math.random() * 80 + 10)],
    }));
  }

  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), a: row.values?.[0], b: row.values?.[1] };
  }

  /** The two ends are named below the lines, so a legend would repeat them. */
  override legendNames(): string[] {
    return [];
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: this.series[0] + ": " + this.fmt(item.a), color: this.tone(item).a },
      { label: this.series[1] + ": " + this.fmt(item.b), color: this.tone(item).a },
    ];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const margin = this.gutter(24);
    const w = this.w - margin * 2,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(data.flatMap((d: Row) => [d.a, d.b]));
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const y1 = PAD.top + h - axis.at(data[i].a) * h,
        y2 = PAD.top + h - axis.at(data[i].b) * h;
      const t = clamp((this.mx - margin) / w, 0, 1);
      const y = y1 + (y2 - y1) * t;
      const d = Math.abs(this.my - y);
      if (d < REACH && d < bestD) {
        bestD = d;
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
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const margin = this.gutter(24);
    const w = this.w - margin * 2,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(data.flatMap((d: Row) => [d.a, d.b]));
    const x1 = margin,
      x2 = margin + w;
    // The end labels are the scale. Close ones are pushed apart, not stacked.
    const lead = this.theme.fontSize + 3;
    const left = labelsAt(
      data.map((d: Row) => PAD.top + h - axis.at(d.a) * h),
      lead,
      PAD.top,
      PAD.top + h,
    );
    const right = labelsAt(
      data.map((d: Row) => PAD.top + h - axis.at(d.b) * h),
      lead,
      PAD.top,
      PAD.top + h,
    );
    this.rule(x1, PAD.top, x1, PAD.top + h, this.theme.gridStrong);
    this.rule(x2, PAD.top, x2, PAD.top + h, this.theme.gridStrong);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const col = this.tone(d);
      const y1 = PAD.top + h - axis.at(d.a) * h,
        y2 = PAD.top + h - axis.at(d.b) * h;
      ctx.globalAlpha = this.focus(i, 0.25);
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      this.dot(x1, y1, 4.5, col.a);
      this.dot(x2, y2, 4.5, col.a);
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textBaseline = "middle";
      ctx.textAlign = "right";
      const [leftY, rightY] = [left.get(i), right.get(i)];
      if (leftY !== undefined) ctx.fillText(this.cut(d.label, margin - 14), x1 - 10, leftY);
      ctx.textAlign = "left";
      if (rightY !== undefined) ctx.fillText(this.cut(d.label, margin - 14), x2 + 10, rightY);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.textFont(600, 11);
    ctx.textAlign = "center";
    ctx.fillText(this.series[0], x1, PAD.top + h + 16);
    ctx.fillText(this.series[1], x2, PAD.top + h + 16);
  }
}

function labelsAt(ys: readonly number[], gap: number, lo: number, hi: number): Map<number, number> {
  const order = ys
    .map((_, i) => i)
    .filter((i) => Number.isFinite(ys[i]))
    .sort((a, b) => ys[a] - ys[b]);
  const step = Math.max(1, Math.ceil(order.length / (Math.floor((hi - lo) / gap) + 1)));
  const kept = order.filter((_, rank) => rank % step === 0);
  const places = spread(
    kept.map((i) => ys[i]),
    gap,
    lo,
    hi,
  );
  return new Map(kept.map((i, k) => [i, places[k]]));
}

/** Move label centers apart to at least `gap`, inside `lo`–`hi`, keeping their order. */
function spread(ys: readonly number[], gap: number, lo: number, hi: number): number[] {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);
  const step = Math.min(gap, (hi - lo) / Math.max(1, ys.length - 1));
  // Labels that would touch form a block centered on its own points.
  const blocks: { sum: number; size: number }[] = [];
  const top = (b: { sum: number; size: number }) => b.sum / b.size - ((b.size - 1) * step) / 2;
  for (const i of order) {
    blocks.push({ sum: ys[i], size: 1 });
    while (blocks.length > 1) {
      const a = blocks[blocks.length - 2];
      const b = blocks[blocks.length - 1];
      if (top(a) + a.size * step <= top(b)) break;
      blocks.splice(-2, 2, { sum: a.sum + b.sum, size: a.size + b.size });
    }
  }
  const out = ys.slice();
  let k = 0;
  for (const block of blocks) for (let j = 0; j < block.size; j++) out[order[k++]] = top(block) + j * step;
  let floor = lo;
  for (const i of order) {
    out[i] = Math.max(out[i], floor);
    floor = out[i] + step;
  }
  let limit = hi;
  for (let n = order.length - 1; n >= 0; n--) {
    out[order[n]] = Math.min(out[order[n]], limit);
    limit = out[order[n]] - step;
  }
  return out;
}
