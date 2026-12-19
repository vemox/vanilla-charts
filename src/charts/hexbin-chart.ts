import { ChartBase, PALETTE, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

interface Hex {
  x: number;
  y: number;
  count: number;
}

/** Raw `x`/`y` rows counted in hexagons. Opacity follows the count. */
export class HexbinChart extends ChartBase<Row> {
  private kept: { key: string; hexes: Hex[]; size: number } | null = null;

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Hexagonal Binning", "hexbin", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 500 }, () => ({
      x: (Math.random() + Math.random()) * 50,
      y: (Math.random() + Math.random()) * 50,
    }));
  }

  override hoverCount(): number {
    return this.bins().hexes.length;
  }

  private bins(): { hexes: Hex[]; size: number } {
    const PAD = this.pad;
    const w = Math.max(1, this.w - PAD.left - PAD.right);
    const h = Math.max(1, this.h - PAD.top - PAD.bottom);
    const key = `${this.dataGen}:${this.data.length}:${w}x${h}`;
    if (this.kept?.key === key) return this.kept;
    const size = Math.max(6, Math.min(w / 24, 16));
    const stepX = size * Math.sqrt(3);
    const stepY = size * 1.5;
    const ax = this.xScale();
    const ay = this.yScale();
    const found = new Map<string, Hex>();
    for (const row of this.rows()) {
      const px = ax.at(row.x) * w;
      const py = h - ay.at(row.y) * h;
      if (!(px >= 0) || !(py >= 0) || px > w || py > h) continue;
      // The two candidate rows overlap by half a step. The nearer center wins.
      let best: { id: string; x: number; y: number } | null = null;
      let gap = Infinity;
      for (const r of [Math.floor(py / stepY), Math.floor(py / stepY) + 1]) {
        const shift = r % 2 === 0 ? 0 : stepX / 2;
        const c = Math.round((px - shift) / stepX);
        const x = c * stepX + shift;
        const y = r * stepY;
        const d = Math.hypot(px - x, py - y);
        if (d < gap) {
          gap = d;
          best = { id: `${c}:${r}`, x, y };
        }
      }
      if (!best) continue;
      const hex = found.get(best.id);
      if (hex) hex.count++;
      else found.set(best.id, { x: PAD.left + best.x, y: PAD.top + best.y, count: 1 });
    }
    this.kept = { key, size, hexes: [...found.values()] };
    return this.kept;
  }

  override tooltipTitle(): string {
    const count = this.bins().hexes[this.hoverIdx]?.count ?? 0;
    return `${count} ${count === 1 ? "row" : "rows"}`;
  }

  override tooltipRows(): TooltipRow[] {
    const hex = this.bins().hexes[this.hoverIdx];
    if (!hex) return [];
    const PAD = this.pad;
    const ax = this.xScale();
    const ay = this.yScale();
    const x = ax.lo + ((hex.x - PAD.left) / (this.w - PAD.left - PAD.right)) * (ax.hi - ax.lo);
    const y = ay.hi - ((hex.y - PAD.top) / (this.h - PAD.top - PAD.bottom)) * (ay.hi - ay.lo);
    return [
      {
        label: `Around X ${this.fmt(+x.toPrecision(3))}, Y ${this.fmt(+y.toPrecision(3))}`,
        color: PALETTE[1].a,
      },
    ];
  }

  override updateHover(): void {
    const { hexes, size } = this.bins();
    this.hoverIdx = hexes.findIndex((hex) => Math.hypot(this.mx - hex.x, this.my - hex.y) < size * 0.9);
  }

  override render(): void {
    const { ctx } = this;
    const PAD = this.pad;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right;
    const h = this.h - PAD.top - PAD.bottom;
    this.drawYAxis(PAD.left, PAD.top, w, h, this.yScale());
    const { hexes, size } = this.bins();
    const most = hexes.reduce((m, hex) => Math.max(m, hex.count), 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD.left, PAD.top, w, h);
    ctx.clip();
    hexes.forEach((hex, i) => {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const angle = Math.PI / 6 + (k * Math.PI) / 3;
        ctx.lineTo(hex.x + Math.cos(angle) * (size - 0.75), hex.y + Math.sin(angle) * (size - 0.75));
      }
      ctx.closePath();
      ctx.fillStyle =
        i === this.hoverIdx ? this.theme.fg : rgba(PALETTE[1].a, 0.15 + (hex.count / most) * 0.8);
      ctx.fill();
    });
    ctx.restore();
    this.drawXAxis(PAD.left, PAD.top + h, w, this.xScale());
  }
}
