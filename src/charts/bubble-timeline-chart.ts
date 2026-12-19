import { timeOf, maxOf, ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class BubbleTimelineChart extends ChartBase<Row> {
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

  private radius(rowH: number): (d: Row) => number {
    const most = maxOf(this.rows().map((d) => d.size)) || 1;
    const reach = Math.max(6, Math.min(22, rowH * 0.48));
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
    const padLeft = this.gutter(68, cats);
    const w = this.w - padLeft - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const n = cats.length;
    const rowH = h / n;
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
    const padLeft = this.gutter(68, cats);
    const w = this.w - padLeft - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const n = cats.length;
    const rowH = h / n;
    const axis = this.xScale();
    const radius = this.radius(rowH);
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let r = 0; r < n; r++) {
      const y = PAD.top + r * rowH + rowH / 2;
      ctx.fillText(this.cut(cats[r], padLeft - 14), padLeft - 8, y);
      ctx.strokeStyle = this.theme.grid;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + w, y);
      ctx.stroke();
    }
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const r = radius(d);
      const x = padLeft + axis.at(d.x) * w;
      const y = PAD.top + d.cat * rowH + rowH / 2;
      ctx.beginPath();
      ctx.arc(x, y, hov ? r * 1.15 : r, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col.a, hov ? 0.85 : 0.55);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = rgba(col.a, 0.9);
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
