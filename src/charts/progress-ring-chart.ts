import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  clamp,
  fitRingWidth,
  snap,
  strokeRing,
} from "../core.ts";

type Row = Record<string, any>;

/** One percentage as a ring. Rows: `{ label, value }`. */
export class ProgressRingChart extends ChartBase<Row> {
  protected override entrance: Entrance = "sweep";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Progress Ring", "progressring", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [{ label: "Goal completion", value: Math.floor(Math.random() * 70 + 15) }];
  }

  override addData(): void {
    this.data[0].value = Math.round(clamp(this.data[0].value + (Math.random() - 0.5) * 24, 5, 98));
  }

  private get target(): number {
    return Math.max(0, Number(this.rows()[0]?.value) || 0);
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `${this.fmt(item.value)} of ${this.fmt(this.full)}`, color: PALETTE[0].a }];
  }

  override updateHover(): void {
    const cx = snap(this.w / 2),
      cy = snap(this.h / 2);
    const dist = Math.hypot(this.mx - cx, this.my - cy);
    const r = Math.max(12, Math.min(this.w, this.h) / 2 - 8);
    const lw = fitRingWidth(r, 10);
    this.hoverIdx = dist >= r - lw / 2 - 1 && dist <= r + lw / 2 + 1 ? 0 : -1;
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const cx = snap(this.w / 2),
      cy = snap(this.h / 2);
    const r = Math.max(12, Math.min(this.w, this.h) / 2 - 8);
    const shown = this.target;
    const frac = clamp(shown / this.full, 0, 1);
    strokeRing(ctx, cx, cy, r, frac, fitRingWidth(r, 10), PALETTE[0].a, this.track);
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, 20);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.percent(shown), cx, cy + 1);
  }
}
