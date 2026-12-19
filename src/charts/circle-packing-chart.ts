import { ChartBase, rgba, sumOf, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

interface Disc {
  x: number;
  y: number;
  r: number;
}

/** Circle area follows `value`. */
export class CirclePackingChart extends ChartBase<Row> {
  private discs: Disc[] = [];

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Circle Packing", "circlepack", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const names = [
      "Core",
      "API",
      "Docs",
      "Web",
      "Auth",
      "Jobs",
      "CLI",
      "Mail",
      "Search",
      "Media",
      "Logs",
      "Beta",
    ];
    this.data = names.map((label) => ({ label, value: Math.round(Math.random() * 80 + 15) }));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  /** Start on a spiral, largest first, then push overlaps apart and pull toward the center. */
  private pack(): Disc[] {
    const rows = this.rows();
    const { w, h } = this;
    const values = rows.map((row) => Math.max(0, Number(row.value) || 0));
    const unit = Math.sqrt((w * h * 0.5) / (Math.PI * (sumOf(values) || 1)));
    const discs = values.map((value): Disc => ({ x: w / 2, y: h / 2, r: Math.sqrt(value) * unit }));
    const order = discs.map((_, i) => i).sort((a, b) => discs[b].r - discs[a].r);
    order.forEach((i, at) => {
      const reach = Math.sqrt(at / Math.max(1, order.length)) * Math.min(w, h) * 0.5;
      discs[i].x += Math.cos(at * 2.39996) * reach * (w / Math.min(w, h));
      discs[i].y += Math.sin(at * 2.39996) * reach;
    });
    const rounds = Math.min(240, Math.ceil(200_000 / Math.max(1, discs.length ** 2)) + 20);
    for (let round = 0; round < rounds; round++) {
      const pull = round < rounds * 0.7 ? 0.012 : 0;
      for (const a of discs) {
        a.x += (w / 2 - a.x) * pull;
        a.y += (h / 2 - a.y) * pull;
        for (const b of discs) {
          if (a === b) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const reach = a.r + b.r + 2;
          // Most pairs are apart, and a square root for each would be slow.
          if (dx * dx + dy * dy >= reach * reach) continue;
          const gap = Math.hypot(dx, dy) || 0.01;
          const push = (reach - gap) / 2;
          a.x += (dx / gap) * push;
          a.y += (dy / gap) * push;
          b.x -= (dx / gap) * push;
          b.y -= (dy / gap) * push;
        }
        a.x = Math.min(Math.max(a.x, a.r + 2), Math.max(a.r + 2, w - a.r - 2));
        a.y = Math.min(Math.max(a.y, a.r + 2), Math.max(a.r + 2, h - a.r - 2));
      }
    }
    return discs;
  }

  override updateHover(): void {
    this.hoverIdx = this.discs.findIndex((d) => Math.hypot(this.mx - d.x, this.my - d.y) < d.r);
  }

  private packed = "";

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const rows = this.rows();
    const key = `${this.w}x${this.h}:${rows.map((row) => row.value).join()}`;
    if (key !== this.packed) {
      this.packed = key;
      this.discs = this.pack();
    }
    this.discs.forEach((d, i) => {
      if (!(d.r > 0)) return;
      const tone = this.tone(rows[i]);
      const fill = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
      fill.addColorStop(0, rgba(tone.a, 0.9));
      fill.addColorStop(1, rgba(tone.b, 0.5));
      ctx.beginPath();
      ctx.arc(d.x, d.y, i === this.hoverIdx ? d.r + 2 : d.r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = rgba(tone.a, 0.9);
      ctx.stroke();
      if (d.r <= 16) return;
      const font = this.textFont(700, 11);
      ctx.fillStyle = this.textOn(rgba(tone.a, 0.9));
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(rows[i].label, d.r * 1.7, font), d.x, d.y);
    });
  }
}
