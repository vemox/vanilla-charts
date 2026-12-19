import { ChartBase, PALETTE, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

const CELL = 4;
const LEVELS = [0.12, 0.28, 0.45, 0.62, 0.8];

/** Point density of raw `x`/`y` rows as filled levels. `weight` counts a row more than once. */
export class ContourPlotChart extends ChartBase<Row> {
  private field: { key: string; cols: number; rows: number; values: Float64Array } | null = null;

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Contour Plot", "contourplot", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let c = 0; c < 3; c++) {
      const cx = Math.random() * 60 + 20;
      const cy = Math.random() * 60 + 20;
      const near = () => (Math.random() + Math.random() + Math.random() - 1.5) * 26;
      for (let i = 0; i < 60; i++) this.data.push({ x: cx + near(), y: cy + near() });
    }
  }

  /** Bin to the cell grid, then blur twice per axis. The cost does not grow with the kernel. */
  private density(): { cols: number; rows: number; values: Float64Array } {
    const pad = this.pad;
    const w = Math.max(1, this.w - pad.left - pad.right);
    const h = Math.max(1, this.h - pad.top - pad.bottom);
    const key = `${this.dataGen}:${this.data.length}:${w}x${h}`;
    if (this.field?.key === key) return this.field;
    const cols = Math.ceil(w / CELL);
    const rows = Math.ceil(h / CELL);
    const values = new Float64Array(cols * rows);
    const ax = this.xScale();
    const ay = this.yScale();
    for (const row of this.rows()) {
      const c = Math.floor(ax.at(row.x) * cols);
      const r = Math.floor((1 - ay.at(row.y)) * rows);
      if (c >= 0 && r >= 0 && c <= cols && r <= rows) {
        values[Math.min(r, rows - 1) * cols + Math.min(c, cols - 1)] += Number(row.weight ?? 1) || 0;
      }
    }
    const reach = Math.max(1, Math.round(Math.min(cols, rows) * 0.09));
    for (let pass = 0; pass < 3; pass++) {
      for (let r = 0; r < rows; r++) blur(values, r * cols, 1, cols, reach);
      for (let c = 0; c < cols; c++) blur(values, c, cols, rows, reach);
    }
    const peak = values.reduce((a, b) => Math.max(a, b), 0) || 1;
    for (let i = 0; i < values.length; i++) values[i] /= peak;
    this.field = { key, cols, rows, values };
    return this.field;
  }

  private cellAt(): number {
    const { cols, rows, values } = this.density();
    const c = Math.floor((this.mx - this.pad.left) / CELL);
    const r = Math.floor((this.my - this.pad.top) / CELL);
    return c >= 0 && r >= 0 && c < cols && r < rows ? values[r * cols + c] : NaN;
  }

  override tooltipTitle(): string {
    const pad = this.pad;
    const ax = this.xScale();
    const ay = this.yScale();
    const x = ax.lo + ((this.mx - pad.left) / (this.w - pad.left - pad.right)) * (ax.hi - ax.lo);
    const y = ay.hi - ((this.my - pad.top) / (this.h - pad.top - pad.bottom)) * (ay.hi - ay.lo);
    return `X ${this.fmt(+x.toPrecision(3))}, Y ${this.fmt(+y.toPrecision(3))}`;
  }

  override tooltipRows(): TooltipRow[] {
    return [{ label: `${Math.round(this.cellAt() * 100)}% of the peak density`, color: PALETTE[1].a }];
  }

  override updateHover(): void {
    this.hoverIdx = this.cellAt() > 0.01 ? 0 : -1;
  }

  override render(): void {
    const { ctx, pad } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    const { cols, rows, values } = this.density();
    this.drawYAxis(pad.left, pad.top, w, h, this.yScale());
    const colors = [
      rgba(PALETTE[0].a, 0.16),
      rgba(PALETTE[0].a, 0.3),
      rgba(PALETTE[7].a, 0.42),
      rgba(PALETTE[1].a, 0.55),
      rgba(PALETTE[5].a, 0.72),
    ];
    for (let r = 0; r < rows; r++) {
      // One rectangle per run of equal cells.
      let from = 0;
      let level = levelOf(values[r * cols]);
      for (let c = 1; c <= cols; c++) {
        const next = c < cols ? levelOf(values[r * cols + c]) : -2;
        if (next === level) continue;
        if (level >= 0) {
          ctx.fillStyle = colors[level];
          ctx.fillRect(
            pad.left + from * CELL,
            pad.top + r * CELL,
            Math.min((c - from) * CELL, w - from * CELL),
            Math.min(CELL, h - r * CELL),
          );
        }
        from = c;
        level = next;
      }
    }
    this.drawXAxis(pad.left, pad.top + h, w, this.xScale());
  }
}

/** Index of the highest level that `value` reaches, or -1. */
function levelOf(value: number): number {
  let level = LEVELS.length - 1;
  while (level >= 0 && !(value >= LEVELS[level])) level--;
  return level;
}

/** Box blur along one line of the grid, in place. */
function blur(values: Float64Array, from: number, stride: number, count: number, reach: number): void {
  const line = new Float64Array(count);
  for (let i = 0; i < count; i++) line[i] = values[from + i * stride];
  let sum = 0;
  for (let i = 0; i < Math.min(reach, count); i++) sum += line[i];
  for (let i = 0; i < count; i++) {
    if (i + reach < count) sum += line[i + reach];
    if (i - reach - 1 >= 0) sum -= line[i - reach - 1];
    values[from + i * stride] = sum / (reach * 2 + 1);
  }
}
