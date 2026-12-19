import {
  ChartBase,
  PALETTE,
  niceScale,
  finiteRange,
  rgba,
  type ChartOptions,
  type Scale,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

interface Grid {
  keys: string[];
  scales: Scale[];
  cell: number;
  x0: number;
  y0: number;
}

const INSET = 5;

/** Every pair of numeric fields as a small scatter plot. `options.columns` picks the fields. */
export class ScatterMatrixChart extends ChartBase<Row> {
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
      return niceScale(lo, hi);
    });
    const cell = Math.min(this.w, this.h) / Math.max(1, keys.length);
    return {
      keys,
      scales,
      cell,
      x0: (this.w - cell * keys.length) / 2,
      y0: (this.h - cell * keys.length) / 2,
    };
  }

  private spot(grid: Grid, row: Row, r: number, c: number): [number, number] {
    const size = grid.cell - INSET * 2;
    return [
      grid.x0 + c * grid.cell + INSET + grid.scales[c].at(row[grid.keys[c]]) * size,
      grid.y0 + (r + 1) * grid.cell - INSET - grid.scales[r].at(row[grid.keys[r]]) * size,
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
    const c = Math.floor((this.mx - grid.x0) / grid.cell);
    const r = Math.floor((this.my - grid.y0) / grid.cell);
    const n = grid.keys.length;
    if (c < 0 || r < 0 || c >= n || r >= n || r === c) return;
    this.cell = { r, c };
    let near = 7;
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
    const { keys, cell, x0, y0 } = grid;
    if (keys.length < 2) return this.drawEmpty("Need two numeric fields");
    for (let r = 0; r < keys.length; r++) {
      for (let c = 0; c < keys.length; c++) {
        ctx.strokeStyle = this.theme.grid;
        ctx.lineWidth = 1;
        ctx.strokeRect(
          Math.round(x0 + c * cell) + 2.5,
          Math.round(y0 + r * cell) + 2.5,
          Math.round(cell) - 5,
          Math.round(cell) - 5,
        );
        if (r === c) {
          const font = this.textFont(700, 11);
          ctx.fillStyle = this.theme.muted;
          ctx.font = font;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(this.cut(keys[r], cell - 10, font), x0 + (c + 0.5) * cell, y0 + (r + 0.5) * cell);
          continue;
        }
        const color = PALETTE[(r + c) % PALETTE.length].a;
        ctx.fillStyle = rgba(color, 0.6);
        this.data.forEach((row, i) => {
          const [x, y] = this.spot(grid, row, r, c);
          ctx.beginPath();
          ctx.arc(x, y, i === this.hoverIdx ? 3.5 : 1.6, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }
  }
}
