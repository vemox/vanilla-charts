/* 2D histogram: bins raw x/y observations. Not a pre-binned heatmap. */
import { finite, ChartBase, PALETTE, rgba, type ChartOptions, type TooltipRow } from "../core.ts";
import { bin2d, type Bin2D } from "../lod.ts";

type Row = { x?: number; y?: number };

export class Hist2DChart extends ChartBase<Row> {
  binsX = 12;
  binsY = 8;
  private _key = "";
  private _bins: Bin2D | null = null;
  private _tip = "";

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "2D Histogram", "hist2d", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const rows: Row[] = [];
    let seed = 20261208;
    const rand = function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < 240; i++) {
      const gx = rand() + rand() + rand();
      const gy = rand() + rand();
      rows.push({ x: gx * 30 + 5, y: gy * 40 + 8 });
    }
    this.data = rows;
  }

  override tooltipTitle(): string {
    return "Bin";
  }

  override tooltipRows(): TooltipRow[] {
    return [{ label: this._tip || "Empty", color: PALETTE[0].a }];
  }

  private bins(): Bin2D {
    const key = this.dataGen + ":" + this.data.length + ":" + this.binsX + "x" + this.binsY;
    if (this._bins && key === this._key) return this._bins;
    const rows = this.data as Row[];
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (let i = 0; i < rows.length; i++) {
      const x = finite(rows[i].x, NaN),
        y = finite(rows[i].y, NaN);
      if (Number.isNaN(x + y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (!Number.isFinite(minX)) {
      minX = 0;
      maxX = 1;
      minY = 0;
      maxY = 1;
    }
    if (maxX === minX) maxX = minX + 1;
    if (maxY === minY) maxY = minY + 1;
    this._bins = bin2d(
      rows.length,
      (i: number) => (typeof rows[i].x === "number" ? (rows[i].x as number) : NaN),
      (i: number) => (typeof rows[i].y === "number" ? (rows[i].y as number) : NaN),
      this.binsX,
      this.binsY,
      minX,
      maxX,
      minY,
      maxY,
    );
    this._key = key;
    return this._bins;
  }

  private cellAt(plotW: number, plotH: number): { col: number; row: number; count: number } | null {
    const PAD = this.pad;
    const bins = this.bins();
    if (this.mx < PAD.left || this.my < PAD.top || this.mx > PAD.left + plotW || this.my > PAD.top + plotH)
      return null;
    const cw = plotW / bins.cols;
    const ch = plotH / bins.rows;
    const c = Math.floor((this.mx - PAD.left) / cw);
    const r = Math.floor((this.my - PAD.top) / ch);
    if (c < 0 || r < 0 || c >= bins.cols || r >= bins.rows) return null;
    const lx = this.mx - (PAD.left + c * cw);
    const ly = this.my - (PAD.top + r * ch);
    if (lx < 0.5 || ly < 0.5 || lx > cw - 0.5 || ly > ch - 0.5) return null;
    return { col: c, row: r, count: bins.counts[r * bins.cols + c] };
  }

  override updateHover(): void {
    const PAD = this.pad;
    this.hit = null;
    this.hoverIdx = -1;
    this._tip = "";
    if (this.data.length === 0) return;
    const w = this.w - PAD.left - PAD.right;
    const h = this.h - PAD.top - PAD.bottom;
    const cell = this.cellAt(w, h);
    if (!cell || cell.count <= 0) return;
    const bins = this.bins();
    const id = cell.row * bins.cols + cell.col;
    const source = bins.first[id];
    if (source < 0) return;
    const x0 = bins.minX + (cell.col / bins.cols) * (bins.maxX - bins.minX);
    const x1 = bins.minX + ((cell.col + 1) / bins.cols) * (bins.maxX - bins.minX);
    const y1 = bins.maxY - (cell.row / bins.rows) * (bins.maxY - bins.minY);
    const y0 = bins.maxY - ((cell.row + 1) / bins.rows) * (bins.maxY - bins.minY);
    this._tip =
      cell.count +
      " obs · x " +
      x0.toFixed(1) +
      "–" +
      x1.toFixed(1) +
      " · y " +
      y0.toFixed(1) +
      "–" +
      y1.toFixed(1);
    this.hoverIdx = source;
    this.hit = {
      datum: this.data[source],
      sourceIndex: source,
      markType: "hist2d",
      distancePx: 0,
      anchorX: PAD.left + (cell.col + 0.5) * (w / bins.cols),
      anchorY: PAD.top + (cell.row + 0.5) * (h / bins.rows),
      aggregated: cell.count > 1,
      aggregateCount: cell.count,
    };
  }

  override render(): void {
    const PAD = this.pad;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w - PAD.left - PAD.right;
    const h = this.h - PAD.top - PAD.bottom;
    const bins = this.bins();
    var maxC = 1;
    for (var i = 0; i < bins.counts.length; i++) if (bins.counts[i] > maxC) maxC = bins.counts[i];
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let tick = 0; tick <= 4; tick++) {
      const yVal = bins.maxY - ((bins.maxY - bins.minY) * tick) / 4;
      ctx.fillText(this.short(yVal), PAD.left - 8, PAD.top + (tick / 4) * h);
    }
    var maxC = 1;
    for (var i = 0; i < bins.counts.length; i++) if (bins.counts[i] > maxC) maxC = bins.counts[i];
    const cw = w / bins.cols;
    const ch = h / bins.rows;
    const hover = this.hit;
    for (let r = 0; r < bins.rows; r++) {
      for (let c = 0; c < bins.cols; c++) {
        const count = bins.counts[r * bins.cols + c];
        const t = count / maxC;
        ctx.fillStyle = rgba(PALETTE[0].a, 0.08 + 0.85 * t);
        ctx.fillRect(
          PAD.left + c * cw + 0.5,
          PAD.top + r * ch + 0.5,
          Math.max(0, cw - 1),
          Math.max(0, ch - 1),
        );
        if (hover && hover.anchorX != null) {
          const hx = Math.floor((hover.anchorX - PAD.left) / cw);
          const hy = Math.floor((hover.anchorY - PAD.top) / ch);
          if (hx === c && hy === r) {
            ctx.strokeStyle = this.theme.fg;
            ctx.strokeRect(
              PAD.left + c * cw + 1,
              PAD.top + r * ch + 1,
              Math.max(0, cw - 2),
              Math.max(0, ch - 2),
            );
          }
        }
      }
    }
    this.drawXLabels(PAD.left, PAD.top + h, w, [
      this.short(bins.minX),
      this.short((bins.minX + bins.maxX) / 2),
      this.short(bins.maxX),
    ]);
  }
}
