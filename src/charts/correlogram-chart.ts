import {
  ChartBase,
  rgba,
  numericColumns,
  pearson,
  pointInCell,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, number | string>;

/**
 * Pearson correlation matrix. This is not a scatter-matrix of raw pairs.
 * Cells are coefficients in [-1, 1].
 */
export class CorrelogramChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Correlogram", "correlogram", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 24; i++) {
      const a = i + (i % 3);
      const b = a * 0.8 + (i % 5) - 2;
      const c = 40 - a * 0.5 + (i % 4);
      const d = (i * 3) % 11;
      this.data.push({ a, b, c, d });
    }
  }

  override tooltipTitle(item: Row): string {
    const info = this.matrix();
    const n = info.keys.length;
    if (n === 0 || this.hoverIdx < 0) return "Correlation";
    const r = Math.floor(this.hoverIdx / n);
    const c = this.hoverIdx % n;
    return `${info.keys[r]} × ${info.keys[c]}`;
  }

  override tooltipRows(): TooltipRow[] {
    const info = this.matrix();
    const n = info.keys.length;
    if (n === 0 || this.hoverIdx < 0) return [];
    const value = info.matrix[this.hoverIdx];
    return [{ label: Number.isFinite(value) ? value.toFixed(2) : "n/a", color: this.theme.accent }];
  }

  override updateHover(): void {
    this.hoverIdx = -1;
    const info = this.matrix();
    const n = info.keys.length;
    const box = this.grid(n);
    if (!box) return;
    const c = Math.floor((this.mx - box.x0) / box.cw);
    const r = Math.floor((this.my - box.y0) / box.ch);
    if (c < 0 || r < 0 || c >= n || r >= n) return;
    if (!pointInCell(this.mx, this.my, box.x0 + c * box.cw, box.y0 + r * box.ch, box.cw, box.ch)) return;
    this.hoverIdx = r * n + c;
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const info = this.matrix();
    const n = info.keys.length;
    if (n < 2) {
      this.drawEmpty("Need two numeric columns");
      return;
    }
    const box = this.grid(n);
    if (!box) return;
    ctx.font = this.font;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = this.theme.muted;
    for (let i = 0; i < n; i++) {
      ctx.fillText(info.keys[i], box.x0 + (i + 0.5) * box.cw, box.y0 - 4);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i < n; i++) {
      ctx.fillText(info.keys[i], box.x0 - 6, box.y0 + (i + 0.5) * box.ch);
    }
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const value = info.matrix[r * n + c];
        const cell = pointBox(box.x0 + c * box.cw, box.y0 + r * box.ch, box.cw, box.ch);
        const hot = this.hoverIdx === r * n + c;
        const fill = hot ? this.theme.fg : corrColor(value, this.theme.bad, this.theme.good, this.track);
        ctx.fillStyle = fill;
        ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
        if (box.cw > 36 && Number.isFinite(value)) {
          ctx.fillStyle = this.textOn(fill);
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(value.toFixed(2), cell.x + cell.w / 2, cell.y + cell.h / 2);
        }
      }
    }
  }

  private matrix(): { keys: string[]; matrix: number[] } {
    const { keys, cols } = numericColumns(this.data as Record<string, unknown>[]);
    const n = keys.length;
    const matrix = new Array<number>(n * n);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) matrix[r * n + c] = r === c ? 1 : pearson(cols[r], cols[c]);
    }
    return { keys, matrix };
  }

  private grid(n: number): { x0: number; y0: number; cw: number; ch: number } | null {
    if (n < 1) return null;
    const left = Math.max(this.pad.left, 36);
    const top = this.pad.top + 8;
    const w = this.w - left - 12;
    const h = this.h - top - 12;
    if (!(w > 8) || !(h > 8)) return null;
    return { x0: left, y0: top, cw: w / n, ch: h / n };
  }
}

function pointBox(
  x: number,
  y: number,
  w: number,
  h: number,
): { x: number; y: number; w: number; h: number } {
  const gx = Math.min(w * 0.12, 3);
  const gy = Math.min(h * 0.12, 3);
  return { x: x + gx / 2, y: y + gy / 2, w: Math.max(0, w - gx), h: Math.max(0, h - gy) };
}

/** Sign picks the hue and strength picks the opacity, so a weak pair stays quiet. */
function corrColor(value: number, neg: string, pos: string, missing: string): string {
  if (!Number.isFinite(value)) return missing;
  return rgba(value >= 0 ? pos : neg, 0.1 + 0.9 * Math.min(1, Math.abs(value)));
}
