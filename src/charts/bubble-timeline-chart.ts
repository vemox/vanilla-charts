import { ChartBase, type ChartOptions, type Entrance, type TooltipRow, maxOf, timeOf } from "../core.ts";

type Row = Record<string, any>;

/** Events by time and lane, sized by weight. Rows: `{ x, category, size }`. */
export class BubbleTimelineChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Bubble Timeline", "bubbletimeline", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    const rows = ["Infra", "Security", "Product", "Support"];
    this.data = Array.from({ length: 18 }, () => ({
      x: Math.round(Math.random() * 52),
      category: rows[Math.floor(Math.random() * rows.length)],
      size: Math.round(Math.random() * 20 + 4),
    }));
  }

  override shape(row: Row, index: number): Row {
    const cat = this.place("category", row.category ?? row.cat, this.options.categories);
    return {
      ...super.shape(row, index),
      cat,
      idx: cat,
      x: timeOf(row.x ?? row.t),
      size: Math.max(0, Number(row.size ?? row.value ?? 1)),
    };
  }

  get cats(): string[] {
    return this.names("category");
  }

  private reach(rowH: number): number {
    return Math.max(6, Math.min(24, rowH * 0.46));
  }

  private radius(rowH: number): (d: Row) => number {
    const most = maxOf(this.rows().map((d) => d.size)) || 1;
    const reach = this.reach(rowH);
    return (d) => Math.max(2, Math.sqrt(d.size / most) * reach);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: `Size ${this.fmt(item.size)}`, color: this.tone(item).a },
      { label: `At ${this.rowLabel({ x: item._raw.x ?? item._raw.t }, 0)}` },
    ];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const cats = this.cats;
    const names = this.gutter(56, cats);
    const h = this.h - PAD.top - PAD.bottom;
    const n = cats.length;
    const rowH = h / n;
    // Room for a full bubble at both ends of the axis.
    const reach = this.reach(rowH);
    const padLeft = names + reach;
    const w = this.w - padLeft - Math.max(PAD.right, reach + 2);
    const axis = this.xScale();
    const radius = this.radius(rowH);
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const r = radius(d);
      const x = padLeft + axis.at(d.x) * w;
      const y = PAD.top + d.cat * rowH + rowH / 2;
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
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const cats = this.cats;
    const names = this.gutter(56, cats);
    const h = this.h - PAD.top - PAD.bottom;
    const n = cats.length;
    const rowH = h / n;
    // Room for a full bubble at both ends of the axis.
    const reach = this.reach(rowH);
    const padLeft = names + reach;
    const w = this.w - padLeft - Math.max(PAD.right, reach + 2);
    const axis = this.xScale();
    const radius = this.radius(rowH);
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let r = 0; r < n; r++) {
      const y = PAD.top + r * rowH + rowH / 2;
      ctx.fillText(this.cut(cats[r], names - 12), names - 8, y);
      this.rule(names, y, padLeft + w + reach, y, this.theme.gridStrong);
    }
    // Large bubbles first, so a small one is never hidden.
    const order = data.map((_, i) => i).sort((a, b) => data[b].size - data[a].size);
    for (const i of order) {
      const d = data[i];
      const col = this.tone(d);
      const r = radius(d);
      const x = padLeft + axis.at(d.x) * w;
      const y = PAD.top + d.cat * rowH + rowH / 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = this.wash(col.a, this.tint(i, 0.6, 0.9, 0.25));
      ctx.fill();
      ctx.lineWidth = this.css.outlineWidth;
      ctx.strokeStyle = this.theme.marker;
      ctx.stroke();
    }
    this.drawTimeAxis(
      padLeft,
      PAD.top + h,
      w,
      axis,
      typeof data[0]._raw.x !== "number" && data[0]._raw.x != null,
    );
  }
}
