import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type KagiLine,
  type PriceRow,
  type Scale,
  type TooltipRow,
  fillBox,
  finiteRange,
  fmtStep,
  hair,
  kagiLines,
  niceStep,
  priceOf,
  slotAt,
  snap,
} from "../core.ts";

/** Options of `KagiChart`. */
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
  protected override picks = "series" as const;
  protected override morphs = false;
  protected override entrance: Entrance = "wipe";
  reversal: number | null;
  private painted: { gen: number; value: KagiLine[] } | null = null;

  constructor(container: HTMLElement, options?: KagiOptions) {
    super(container, "Kagi", "kagi", { streamable: false, showStats: false, ...options });
    const turn = options?.reversal;
    this.reversal = turn != null && turn > 0 ? turn : null;
    this.fixLegend([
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
    const lines = this.lines();
    const box = this.layout(lines);
    const i = box
      ? slotAt(this.mx, this.pad.left, this.w - this.pad.left - this.pad.right, lines.length - box.first)
      : -1;
    this.hoverIdx = box && i >= 0 ? box.first + i : -1;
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
    const thick = Math.max(2, Math.round(this.lineWidth * 3));
    const thin = this.lineWidth;
    const yang = this.pale(this.theme.good, 0);
    const yin = this.pale(this.theme.bad, 1);
    for (let i = box.first; i < lines.length; i++) {
      const line = lines[i];
      const x = snap(box.x(i));
      ctx.globalAlpha = this.focus(i);
      for (const piece of line.pieces) {
        if (this.strength(piece.yang ? 0 : 1) === 0) continue;
        const size = hair(piece.yang ? thick : thin);
        const top = snap(Math.min(box.y(piece.from), box.y(piece.to)));
        const end = snap(Math.max(box.y(piece.from), box.y(piece.to)));
        ctx.fillStyle = piece.yang ? yang : yin;
        fillBox(ctx, x - snap(size / 2 - 0.01), top, size, Math.max(1, end - top));
      }
      if (i + 1 < lines.length) {
        const last = line.pieces[line.pieces.length - 1];
        const size = hair(last.yang ? thick : thin);
        const next = snap(box.x(i + 1));
        ctx.fillStyle = last.yang ? yang : yin;
        // The shoulder covers both stems so the corners meet square.
        const left = x - snap(size / 2 - 0.01);
        if (this.strength(last.yang ? 0 : 1) > 0)
          fillBox(ctx, left, snap(box.y(line.to)) - snap(size / 2 - 0.01), next - x + size, size);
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
