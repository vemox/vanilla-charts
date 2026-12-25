import type { Point } from "../types.ts";
import {
  ChartBase,
  type ChartOptions,
  PALETTE,
  type Scale,
  type TooltipRow,
  clipRect,
  finiteRange,
  fixedScale,
  hair,
  mixColor,
} from "../core.ts";

type Row = Record<string, any>;

const CELL = 4;
const LEVELS = [0.06, 0.16, 0.28, 0.41, 0.55, 0.7, 0.85];

/** Point density of raw `x`/`y` rows as filled levels. `weight` counts a row more than once. */
export class ContourPlotChart extends ChartBase<Row> {
  private rings: { from: Float64Array; loops: Point[][][] } | null = null;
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

  /** The rows with room around them, so the outer level closes inside the plot. */
  private roomy(field: "x" | "y", domain: readonly [number, number] | undefined): Scale {
    if (domain) return fixedScale(domain[0], domain[1]);
    const { lo, hi } = finiteRange(this.rows().map((row) => row[field]));
    const room = (hi - lo) * 0.26 || 1;
    return fixedScale(lo - room, hi + room);
  }

  override xScale(): Scale {
    return this.roomy("x", this.options.xDomain);
  }

  override yScale(): Scale {
    return this.roomy("y", this.options.yDomain);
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
    return [{ label: `${Math.round(this.cellAt() * 100)}% of the peak density`, color: PALETTE[0].a }];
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
    const ax = this.xScale();
    const ay = this.yScale();
    this.drawRoundY(pad.left, pad.top, w, h, ay.lo, ay.hi);
    ctx.save();
    clipRect(ctx, pad.left, pad.top, w, h);
    ctx.lineWidth = hair(this.lineWidth);
    if (this.rings?.from !== values) {
      this.rings = { from: values, loops: LEVELS.map((level) => outlines(values, cols, rows, level)) };
    }
    this.rings.loops.forEach((loops, i) => {
      const share = i / (LEVELS.length - 1);
      ctx.beginPath();
      for (const loop of loops) {
        loop.forEach((point, k) => {
          const x = pad.left + (point.x + 0.5) * CELL;
          const y = pad.top + (point.y + 0.5) * CELL;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
      ctx.fillStyle = mixColor(this.theme.marker, PALETTE[0].a, 0.14 + share * 0.72);
      ctx.fill("evenodd");
      ctx.strokeStyle = mixColor(this.theme.marker, PALETTE[0].a, 0.34 + share * 0.66);
      ctx.stroke();
    });
    ctx.restore();
    this.rule(pad.left, pad.top + h, pad.left + w, pad.top + h, this.theme.gridStrong);
    this.drawRoundX(pad.left, pad.top + h, w, ax.lo, ax.hi);
  }
}

const TOP = 0;
const RIGHT = 1;
const BOTTOM = 2;
const LEFT = 3;

/**
 * Pairs of cell edges that an outline crosses, by which corners are inside: 8 top left,
 * 4 top right, 2 bottom right, 1 bottom left. The inside is always on the left hand, so
 * the pieces of neighboring cells join end to start.
 */
const CROSSINGS: readonly (readonly number[])[] = [
  [],
  [BOTTOM, LEFT],
  [RIGHT, BOTTOM],
  [RIGHT, LEFT],
  [TOP, RIGHT],
  [TOP, RIGHT, BOTTOM, LEFT],
  [TOP, BOTTOM],
  [TOP, LEFT],
  [LEFT, TOP],
  [BOTTOM, TOP],
  [LEFT, TOP, RIGHT, BOTTOM],
  [RIGHT, TOP],
  [LEFT, RIGHT],
  [BOTTOM, RIGHT],
  [LEFT, BOTTOM],
  [],
];

/** Closed outlines of the area at or above `level`, in grid coordinates (marching squares). */
function outlines(values: Float64Array, cols: number, rows: number, level: number): Point[][] {
  // A frame of zeros around the grid closes every outline.
  const at = (c: number, r: number) => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : values[r * cols + c]);
  const wide = cols + 2;
  const next = new Map<number, number>();
  const points = new Map<number, Point>();
  for (let r = -1; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      const tl = at(c, r);
      const tr = at(c + 1, r);
      const br = at(c + 1, r + 1);
      const bl = at(c, r + 1);
      const code =
        (tl >= level ? 8 : 0) + (tr >= level ? 4 : 0) + (br >= level ? 2 : 0) + (bl >= level ? 1 : 0);
      const pairs = CROSSINGS[code];
      if (pairs.length === 0) continue;
      const cross = (edge: number): number => {
        const down = edge === LEFT || edge === RIGHT;
        const col = edge === RIGHT ? c + 1 : c;
        const row = edge === BOTTOM ? r + 1 : r;
        const id = ((row + 1) * wide + col + 1) * 2 + (down ? 1 : 0);
        if (!points.has(id)) {
          const from = at(col, row);
          const to = down ? at(col, row + 1) : at(col + 1, row);
          const t = (level - from) / (to - from || 1);
          points.set(id, down ? { x: col, y: row + t } : { x: col + t, y: row });
        }
        return id;
      };
      for (let i = 0; i < pairs.length; i += 2) next.set(cross(pairs[i]), cross(pairs[i + 1]));
    }
  }
  const loops: Point[][] = [];
  for (const start of [...next.keys()]) {
    if (!next.has(start)) continue;
    const loop: Point[] = [];
    let id: number | undefined = start;
    while (id !== undefined && next.has(id)) {
      loop.push(points.get(id)!);
      const to: number = next.get(id)!;
      next.delete(id);
      id = to;
    }
    loops.push(loop);
  }
  return loops;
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
