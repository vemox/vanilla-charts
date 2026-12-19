import { ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

interface Tile {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Squarified treemap: area follows `value`, and tiles stay close to square. */
export class TreemapChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Treemap", "treemap", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const names = ["Photos", "Video", "Mail", "Apps", "Music", "System", "Backups", "Other"];
    this.data = names.map((label) => ({ label, value: Math.round(Math.random() * 80 + 12) }));
  }

  private tiles(): Tile[] {
    const rows = this.rows();
    const items = rows
      .map((row, index) => ({ index, value: Number(row.value) }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
    const total = items.reduce((sum, item) => sum + item.value, 0);
    const out: Tile[] = [];
    let box = { x: 0, y: 0, w: this.w, h: this.h };
    const unit = (this.w * this.h) / (total || 1);
    let at = 0;
    while (at < items.length) {
      const side = Math.min(box.w, box.h) || 1;
      // Grow the strip while the worst tile in it gets closer to a square.
      let end = at;
      let area = 0;
      let worst = Infinity;
      while (end < items.length) {
        const next = area + items[end].value * unit;
        const depth = next / side;
        const shape = Math.max(
          (items[at].value * unit) / depth / depth,
          depth / ((items[end].value * unit) / depth),
        );
        if (shape > worst) break;
        worst = shape;
        area = next;
        end++;
      }
      const depth = area / side;
      let offset = 0;
      for (const item of items.slice(at, end)) {
        const length = (item.value * unit) / (depth || 1);
        out.push(
          box.w >= box.h
            ? { index: item.index, x: box.x, y: box.y + offset, w: depth, h: length }
            : { index: item.index, x: box.x + offset, y: box.y, w: length, h: depth },
        );
        offset += length;
      }
      box =
        box.w >= box.h
          ? { ...box, x: box.x + depth, w: box.w - depth }
          : { ...box, y: box.y + depth, h: box.h - depth };
      at = end;
    }
    return out;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const total = this.rows().reduce((sum, row) => sum + Math.max(0, Number(row.value) || 0), 0) || 1;
    return [
      {
        label: `${this.fmt(item.value)} — ${Math.round((item.value / total) * 100)}%`,
        color: this.tone(item).a,
      },
    ];
  }

  override updateHover(): void {
    const tile = this.tiles().find(
      (t) => this.mx >= t.x && this.mx <= t.x + t.w && this.my >= t.y && this.my <= t.y + t.h,
    );
    this.hoverIdx = tile?.index ?? -1;
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const rows = this.rows();
    const tiles = this.tiles();
    if (tiles.length === 0) return this.drawEmpty("No values above zero");
    for (const tile of tiles) {
      const row = rows[tile.index];
      const fill = rgba(this.tone(row).a, tile.index === this.hoverIdx ? 1 : 0.82);
      const x = Math.round(tile.x);
      const y = Math.round(tile.y);
      const w = Math.round(tile.x + tile.w) - x - 1;
      const h = Math.round(tile.y + tile.h) - y - 1;
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, Math.max(0, w), Math.max(0, h));
      if (w < 44 || h < 24) continue;
      const font = this.textFont(600, 11);
      ctx.fillStyle = this.textOn(fill);
      ctx.font = font;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(row.label, w - 12, font), x + 6, y + 6);
    }
  }
}
