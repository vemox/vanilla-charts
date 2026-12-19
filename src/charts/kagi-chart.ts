import {
  type Scale,
  ChartBase,
  finiteRange,
  fmtStep,
  kagiLines,
  niceStep,
  priceOf,
  type ChartOptions,
  type KagiLine,
  type PriceRow,
  type TooltipRow,
} from "../core.ts";

export interface KagiOptions extends ChartOptions {
  /** Price move against the current line that turns it. Defaults to about 6% of the range. */
  reversal?: number;
}

interface Layout {
  x: (index: number) => number;
  y: (price: number) => number;
  slot: number;
  /** First line that fits. Older lines stay in the data and are not drawn. */
  first: number;
  axis: Scale;
}

const MIN_SLOT = 5;

/** Price turns, not time. Line weight carries the yin or yang state. */
export class KagiChart extends ChartBase<PriceRow> {
  reversal: number | null;
  private painted: { gen: number; value: KagiLine[] } | null = null;

  constructor(container: HTMLElement, options?: KagiOptions) {
    super(container, "Kagi", "kagi", { streamable: false, showStats: false, ...options });
    const turn = options?.reversal;
    this.reversal = turn != null && turn > 0 ? turn : null;
    this.setLegend([
      { label: "Yang (thick)", color: "var(--cc-good)" },
      { label: "Yin (thin)", color: "var(--cc-bad)" },
    ]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 120; i++) {
      this.data.push({
        price: 100 + i * 0.08 + Math.sin(i / 5) * 7 + Math.sin(i / 2.3) * 4 + Math.cos(i / 13) * 9,
      });
    }
  }

  override hoverCount(): number {
    return this.lines().length;
  }

  override tooltipTitle(): string {
    const line = this.lines()[this.hoverIdx];
    return line ? (line.dir > 0 ? "Rising line" : "Falling line") : "Kagi";
  }

  override tooltipRows(): TooltipRow[] {
    const line = this.lines()[this.hoverIdx];
    if (!line) return [];
    const last = line.pieces[line.pieces.length - 1];
    return [
      { label: last.yang ? "Yang" : "Yin", color: last.yang ? this.theme.good : this.theme.bad },
      {
        label: `${fmtStep(line.from, this.turn() / 10)} → ${fmtStep(line.to, this.turn() / 10)}`,
        color: this.theme.muted,
      },
      { label: `Reversal ${+this.turn().toPrecision(6)}`, color: this.theme.muted },
    ];
  }

  override updateHover(): void {
    this.hoverIdx = -1;
    const lines = this.lines();
    const box = this.layout(lines);
    if (!box) return;
    const reach = Math.min(8, box.slot / 2);
    const i = box.first + Math.round((this.mx - box.x(box.first)) / box.slot);
    const line = lines[i];
    if (!line || i < box.first || Math.abs(this.mx - box.x(i)) > reach) return;
    const a = box.y(line.from);
    const b = box.y(line.to);
    if (this.my >= Math.min(a, b) - 3 && this.my <= Math.max(a, b) + 3) this.hoverIdx = i;
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const lines = this.lines(true);
    const box = this.layout(lines);
    if (!box) {
      this.drawEmpty("No reversal in this series");
      return;
    }
    const pad = this.pad;
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    this.drawYAxis(pad.left, pad.top, w, h, box.axis);
    const thick = Math.max(2, Math.round(this.lineWidth * 2));
    const thin = Math.max(1, Math.round(this.lineWidth * 0.6));
    for (let i = box.first; i < lines.length; i++) {
      const line = lines[i];
      const x = Math.round(box.x(i));
      const hot = i === this.hoverIdx;
      ctx.globalAlpha = this.hoverIdx < 0 || hot ? 1 : 0.45;
      for (const piece of line.pieces) {
        const size = piece.yang ? thick : thin;
        const top = Math.round(Math.min(box.y(piece.from), box.y(piece.to)));
        const end = Math.round(Math.max(box.y(piece.from), box.y(piece.to)));
        ctx.fillStyle = piece.yang ? this.theme.good : this.theme.bad;
        ctx.fillRect(x - Math.floor(size / 2), top, size, Math.max(1, end - top));
      }
      if (i + 1 < lines.length) {
        const last = line.pieces[line.pieces.length - 1];
        const size = last.yang ? thick : thin;
        const next = Math.round(box.x(i + 1));
        ctx.fillStyle = last.yang ? this.theme.good : this.theme.bad;
        // The shoulder covers both stems so the corners meet square.
        const left = x - Math.floor(size / 2);
        ctx.fillRect(left, Math.round(box.y(line.to)) - Math.floor(size / 2), next - x + size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

  private turn(): number {
    if (this.reversal) return this.reversal;
    const { lo, hi, count } = finiteRange(this.data.map(priceOf));
    return count > 1 && hi > lo ? niceStep((hi - lo) * 0.05) : 0;
  }

  /** What the last frame painted. Hover and keyboard read this instead of rebuilding per pointer move. */
  private lines(rebuild = false): KagiLine[] {
    if (rebuild || !this.painted || this.painted.gen !== this.dataGen) {
      this.painted = { gen: this.dataGen, value: kagiLines(this.data.map(priceOf), this.turn()) };
    }
    return this.painted.value;
  }

  private layout(lines: KagiLine[]): Layout | null {
    const pad = this.pad;
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    if (lines.length === 0 || !(w > 0) || !(h > 0)) return null;
    const shown = Math.max(1, Math.min(lines.length, Math.floor(w / MIN_SLOT)));
    const first = lines.length - shown;
    const slot = w / shown;
    const { lo, hi } = finiteRange(lines.slice(first).flatMap((line) => [line.from, line.to]));
    const axis = this.rangeScale(lo, hi);
    return {
      first,
      slot,
      axis,
      x: (i) => pad.left + (i - first + 0.5) * slot,
      y: (price) => pad.top + h - axis.at(price) * h,
    };
  }
}
