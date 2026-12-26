import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type FigureColumn,
  type PriceRow,
  type TooltipRow,
  finiteRange,
  fmtStep,
  hair,
  niceStep,
  pointAndFigure,
  priceOf,
} from "../core.ts";

/** Options of `PointFigureChart`. */
export interface PointFigureOptions extends ChartOptions {
  /** Price height of one box. Defaults to a round step that gives about 14 rows. */
  boxSize?: number;
  /** Boxes against a column that start the next one. Default 3. */
  reversal?: number;
}

interface Layout {
  cellW: number;
  cellH: number;
  first: number;
  low: number;
  high: number;
  x: (column: number) => number;
  /** Top edge of the box at `level`. */
  y: (level: number) => number;
}

const MIN_CELL = 5;

/** X columns rise, O columns fall. Time is discarded. */
export class PointFigureChart extends ChartBase<PriceRow> {
  protected override picks = "series" as const;
  protected override morphs = false;
  protected override entrance: Entrance = "reveal";
  boxSize: number | null;
  reversal: number;
  private painted: { gen: number; value: FigureColumn[] } | null = null;

  constructor(container: HTMLElement, options?: PointFigureOptions) {
    super(container, "Point and Figure", "pointfigure", { streamable: false, showStats: false, ...options });
    const size = options?.boxSize;
    const turn = options?.reversal;
    this.boxSize = size != null && size > 0 ? size : null;
    this.reversal = turn != null && turn >= 1 ? Math.floor(turn) : 3;
    this.fixLegend([
      { label: "X rising", color: "var(--cc-good)" },
      { label: "O falling", color: "var(--cc-bad)" },
    ]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 320; i++) {
      this.data.push({
        price: 60 + i * 0.02 + Math.sin(i / 3.2) * 5 + Math.sin(i / 8.7) * 5 + Math.cos(i / 41) * 6,
      });
    }
  }

  override hoverCount(): number {
    return this.columns().length;
  }

  override tooltipTitle(): string {
    const col = this.columns()[this.hoverIdx];
    return col ? (col.dir > 0 ? "X column" : "O column") : "Point and figure";
  }

  override tooltipRows(): TooltipRow[] {
    const col = this.columns()[this.hoverIdx];
    if (!col) return [];
    const box = this.box();
    const digits = fine(box);
    const count = col.high - col.low + 1;
    return [
      {
        label: `${fmtStep(col.low * box, digits)} – ${fmtStep(col.high * box, digits)}`,
        color: col.dir > 0 ? this.theme.good : this.theme.bad,
      },
      {
        label: `${count} ${count === 1 ? "box" : "boxes"} of ${+box.toPrecision(6)}`,
        color: this.theme.muted,
      },
    ];
  }

  protected override seriesOf(index: number): number {
    const column = this.columns()[index];
    return column && column.dir > 0 ? 0 : 1;
  }

  override updateHover(): void {
    this.hoverIdx = -1;
    const cols = this.columns();
    const box = this.layout(cols);
    if (!box) return;
    const i = box.first + Math.floor((this.mx - box.x(box.first)) / box.cellW);
    const col = cols[i];
    if (!col || i < box.first) return;
    this.hoverIdx = i;
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const cols = this.columns(true);
    const box = this.layout(cols);
    if (!box) {
      this.drawEmpty("No full box in this series");
      return;
    }
    const pad = this.pad;
    const w = this.w - pad.left - pad.right;
    const step = Math.max(1, Math.ceil(18 / box.cellH));
    const size = this.box();
    ctx.font = this.font;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = this.theme.grid;
    ctx.lineWidth = hair(this.gridWidth);
    ctx.fillStyle = this.theme.muted;
    // Labels sit on round multiples of the step. Lines run between the boxes.
    const from = Math.ceil(box.low / step) * step;
    for (let level = from; level <= box.high; level += step) {
      const y = box.y(level) + box.cellH;
      this.rule(pad.left, y, pad.left + w, y, this.theme.grid, this.gridWidth);
      ctx.fillText(fmtStep(level * size, fine(step * size)), pad.left - 8, y);
    }
    const rx = Math.max(1, Math.min(box.cellW / 2 - Math.max(1, box.cellW * 0.16), box.cellH * 0.62));
    const ry = Math.max(1, box.cellH / 2 - Math.max(1, box.cellH * 0.12));
    ctx.lineWidth = Math.min(this.lineWidth, Math.max(1, Math.min(rx, ry) * 0.6));
    ctx.lineCap = "round";
    const dense = Math.max(1, Math.floor(1 / box.cellH));
    for (let i = box.first; i < cols.length; i++) {
      const col = cols[i];
      const cx = box.x(i) + box.cellW / 2;
      ctx.globalAlpha = this.focus(i);
      const s = col.dir > 0 ? 0 : 1;
      if (this.strength(s) === 0) continue;
      ctx.strokeStyle = this.pale(s === 0 ? this.theme.good : this.theme.bad, s);
      ctx.beginPath();
      for (let level = col.low; level <= col.high; level += dense) {
        const cy = box.y(level) + box.cellH / 2;
        if (col.dir > 0) {
          ctx.moveTo(cx - rx, cy - ry);
          ctx.lineTo(cx + rx, cy + ry);
          ctx.moveTo(cx + rx, cy - ry);
          ctx.lineTo(cx - rx, cy + ry);
        } else {
          ctx.moveTo(cx + rx, cy);
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = "butt";
  }

  private box(): number {
    if (this.boxSize) return this.boxSize;
    const { lo, hi, count } = finiteRange(this.data.map(priceOf));
    return count > 1 && hi > lo ? niceStep((hi - lo) / 16) : 0;
  }

  /** What the last frame painted. Hover and keyboard read this instead of rebuilding per pointer move. */
  private columns(rebuild = false): FigureColumn[] {
    if (rebuild || !this.painted || this.painted.gen !== this.dataGen) {
      this.painted = {
        gen: this.dataGen,
        value: pointAndFigure(this.data.map(priceOf), this.box(), this.reversal),
      };
    }
    return this.painted.value;
  }

  private layout(cols: FigureColumn[]): Layout | null {
    const pad = this.pad;
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    if (cols.length === 0 || !(w > 0) || !(h > 0)) return null;
    const shown = Math.max(1, Math.min(cols.length, Math.floor(w / MIN_CELL)));
    const first = cols.length - shown;
    let low = Infinity;
    let high = -Infinity;
    for (let i = first; i < cols.length; i++) {
      low = Math.min(low, cols[i].low);
      high = Math.max(high, cols[i].high);
    }
    const cellH = h / (high - low + 1);
    // Wide, flat boxes stop reading as X and O, so a short series stays left.
    const cellW = Math.min(w / shown, Math.max(MIN_CELL, cellH * 1.8));
    return {
      cellW,
      cellH,
      first,
      low,
      high,
      x: (i) => pad.left + (i - first) * cellW,
      y: (level) => pad.top + (high - level) * cellH,
    };
  }
}

/** Precision for multiples of `box`: 2.5 needs one decimal, 0.25 needs two. */
function fine(box: number): number {
  for (let digits = 0; digits < 6; digits++) {
    const unit = 10 ** -digits;
    if (Math.abs(box / unit - Math.round(box / unit)) < 1e-6) return unit;
  }
  return 1e-6;
}
