import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  REACH,
  type Scale,
  type TooltipRow,
  crisp,
  finiteRange,
  fixedScale,
  hair,
  snap,
} from "../core.ts";

type Row = Record<string, any>;

interface Grid {
  keys: string[];
  scales: Scale[];
  wide: number;
  high: number;
  x0: number;
  y0: number;
}

const INSET = 10;

/** Every pair of numeric fields as a small scatter plot. `options.columns` picks the fields. */
export class ScatterMatrixChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  private cell = { r: 0, c: 0 };

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Scatter Matrix", "scattermatrix", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 50 }, () => {
      const width = 2 + Math.random() * 4;
      return {
        width: +width.toFixed(1),
        height: +(width * 1.4 + Math.random() * 2).toFixed(1),
        weight: Math.round(90 - width * 9 + Math.random() * 20),
      };
    });
  }

  private grid(): Grid {
    const keys = [
      ...(this.options.columns ??
        // The first rows decide, so a gap in row one does not drop a column.
        [...new Set(this.data.slice(0, 50).flatMap((row) => Object.keys(row)))].filter((key) =>
          this.data.slice(0, 50).some((row) => Number.isFinite(row[key])),
        )),
    ].slice(0, 6);
    const scales = keys.map((key) => {
      const { lo, hi } = finiteRange(this.data.map((row) => row[key]));
      const room = (hi - lo) * 0.04 || 1;
      return fixedScale(lo - room, hi + room);
    });
    const n = Math.max(1, keys.length);
    const high = this.h / n;
    return {
      keys,
      scales,
      wide: Math.min(this.w / n, high * 1.8),
      high,
      x0: (this.w - Math.min(this.w / n, high * 1.8) * n) / 2,
      y0: 0,
    };
  }

  private spot(grid: Grid, row: Row, r: number, c: number): [number, number] {
    return [
      grid.x0 + c * grid.wide + INSET + grid.scales[c].at(row[grid.keys[c]]) * (grid.wide - INSET * 2),
      grid.y0 + (r + 1) * grid.high - INSET - grid.scales[r].at(row[grid.keys[r]]) * (grid.high - INSET * 2),
    ];
  }

  override tooltipTitle(item: Row): string {
    const { keys } = this.grid();
    return item.named ? item.label : `${keys[this.cell.c]} × ${keys[this.cell.r]}`;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const { keys } = this.grid();
    const { r, c } = this.cell;
    const color = PALETTE[(r + c) % PALETTE.length].a;
    return [c, r].map((i) => ({ label: `${keys[i]}: ${this.fmt(item[keys[i]])}`, color }));
  }

  override updateHover(): void {
    this.hoverIdx = -1;
    const grid = this.grid();
    const c = Math.floor((this.mx - grid.x0) / grid.wide);
    const r = Math.floor((this.my - grid.y0) / grid.high);
    const n = grid.keys.length;
    if (c < 0 || r < 0 || c >= n || r >= n || r === c) return;
    this.cell = { r, c };
    let near = REACH;
    this.data.forEach((row, i) => {
      const [x, y] = this.spot(grid, row, r, c);
      const gap = Math.hypot(this.mx - x, this.my - y);
      if (gap < near) {
        near = gap;
        this.hoverIdx = i;
      }
    });
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const grid = this.grid();
    const { keys, wide, high, x0, y0 } = grid;
    if (keys.length < 2) return this.drawEmpty("Need two numeric fields");
    for (let r = 0; r < keys.length; r++) {
      for (let c = 0; c < keys.length; c++) {
        ctx.strokeStyle = this.theme.gridStrong;
        ctx.lineWidth = hair(this.css.axisWidth);
        ctx.strokeRect(crisp(x0 + c * wide + 2), crisp(y0 + r * high + 2), snap(wide - 5), snap(high - 5));
        if (r === c) {
          const font = this.textFont(600, 12);
          ctx.fillStyle = this.theme.muted;
          ctx.font = font;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(this.cut(keys[r], wide - 10, font), x0 + (c + 0.5) * wide, y0 + (r + 0.5) * high);
          continue;
        }
        const color = PALETTE[(r + c) % PALETTE.length].a;
        this.data.forEach((row, i) => {
          const [x, y] = this.spot(grid, row, r, c);
          if (!Number.isFinite(x + y)) return;
          ctx.globalAlpha = this.focus(i, 0.25);
          this.dot(x, y, 2 + this.lit(i), color, this.css.ringWidth / 2);
          ctx.globalAlpha = 1;
        });
      }
    }
  }
}
