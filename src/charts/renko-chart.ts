import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type RenkoBrick,
  type Scale,
  type TooltipRow,
  fillBox,
  niceStep,
  priceOf,
  renkoBricks,
  slotAt,
} from "../core.ts";

type Row = { price?: number; c?: number; y?: number; value?: number };

export interface RenkoOptions extends ChartOptions {
  /** Price height of one brick. Default: a round step that gives about 14 levels. */
  brickSize?: number;
}

/** Fixed-size price bricks. Time is discarded; only moves of one brick print. */
export class RenkoChart extends ChartBase<Row> {
  protected override morphs = false;
  protected override entrance: Entrance = "wipe";
  constructor(container: HTMLElement, options?: RenkoOptions) {
    super(container, "Renko", "renko", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    let price = 100;
    for (let i = 0; i < 60; i++) {
      price += Math.sin(i / 4) * 4 + 0.6;
      this.data.push({ price: +price.toFixed(2) });
    }
  }

  override hoverCount(): number {
    return this.bricks().length;
  }

  override tooltipTitle(): string {
    return "Renko brick";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const brick = this.bricks()[this.hoverIdx];
    if (!brick) return [{ label: `Price ${this.price(priceOf(item))}`, color: this.theme.muted }];
    return [
      {
        label: brick.dir > 0 ? "Up brick" : "Down brick",
        color: brick.dir > 0 ? this.theme.good : this.theme.bad,
      },
      { label: `${this.price(brick.low)} – ${this.price(brick.high)}`, color: this.theme.muted },
    ];
  }

  override updateHover(): void {
    const bricks = this.bricks();
    const box = this.layout(bricks);
    this.hoverIdx = box ? slotAt(this.mx, box.x0, box.w, bricks.length) : -1;
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const bricks = this.bricks();
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const box = this.layout(bricks);
    if (!box) {
      this.drawEmpty("Need a price series");
      return;
    }
    this.drawYAxis(box.x0, this.pad.top, box.w, box.h, box.axis);
    for (let i = 0; i < bricks.length; i++) {
      const brick = bricks[i];
      const x = box.x0 + i * box.slot;
      const y = box.y(brick.high);
      const bh = Math.max(1, box.y(brick.low) - y);

      ctx.globalAlpha = this.focus(i);
      ctx.fillStyle = brick.dir > 0 ? this.theme.good : this.theme.bad;
      fillBox(ctx, x, y, box.size, bh - (bh > 4 ? 1 : 0));
      ctx.globalAlpha = 1;
    }
  }

  private bricks(): RenkoBrick[] {
    const prices = this.data.map(priceOf);
    const finite = prices.filter((n) => Number.isFinite(n));
    if (finite.length < 2) return [];
    let lo = Infinity;
    let hi = -Infinity;
    for (const n of finite) {
      lo = Math.min(lo, n);
      hi = Math.max(hi, n);
    }
    const given = (this.options as RenkoOptions).brickSize;
    const brick = given != null && given > 0 ? given : niceStep((hi - lo) / 14);
    return renkoBricks(prices, brick);
  }

  private layout(bricks: RenkoBrick[]): {
    x0: number;
    w: number;
    h: number;
    slot: number;
    size: number;
    axis: Scale;
    y: (v: number) => number;
  } | null {
    if (bricks.length === 0) return null;
    const pad = this.pad;
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    if (!(w > 0) || !(h > 0)) return null;
    let lo = Infinity;
    let hi = -Infinity;
    for (const brick of bricks) {
      lo = Math.min(lo, brick.low);
      hi = Math.max(hi, brick.high);
    }
    const axis = this.rangeScale(lo, hi);
    const slot = w / bricks.length;
    return {
      x0: pad.left,
      w,
      h,
      slot,
      size: Math.max(1, slot - 1),
      axis,
      y: (v: number) => pad.top + h - axis.at(v) * h,
    };
  }
}
