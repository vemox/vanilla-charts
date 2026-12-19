import {
  Engine,
  ChartBase,
  PALETTE,
  clamp,
  strokeRing,
  fitRingWidth,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class ProgressRingChart extends ChartBase<Row> {
  private shown: number | null = null;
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

  override tick(): void {
    const target = this.target;
    if (this.shown == null || Engine.reducedMotion) this.shown = target;
    if (this.shown === target) {
      this.simActive = false;
      return;
    }
    this.shown += (target - this.shown) * 0.15;
    if (Math.abs(this.shown - target) < this.full * 0.002) this.shown = target;
    this.dirty = true;
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `${this.fmt(item.value)} of ${this.fmt(this.full)}`, color: PALETTE[0].a }];
  }

  override updateHover(): void {
    const cx = this.w / 2,
      cy = this.h / 2;
    const dist = Math.hypot(this.mx - cx, this.my - cy);
    const r = Math.max(12, Math.min(this.w, this.h) / 2 - 8);
    const lw = fitRingWidth(r, 8);
    this.hoverIdx = dist >= r - lw / 2 - 1 && dist <= r + lw / 2 + 1 ? 0 : -1;
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const cx = this.w / 2,
      cy = this.h / 2;
    const r = Math.max(12, Math.min(this.w, this.h) / 2 - 8);
    const shown = this.shown ?? this.target;
    if (shown !== this.target) this.simActive = true;
    const frac = clamp(shown / this.full, 0, 1);
    strokeRing(ctx, cx, cy, r, frac, fitRingWidth(r, 8), PALETTE[0].a, this.track);
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(800, 18);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.percent(shown), cx, cy);
  }
}
