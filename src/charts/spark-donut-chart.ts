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

/** One percentage with a caption. Rows: `{ label, value }`. */
export class SparkDonutChart extends ChartBase<Row> {
  protected override entrance: Entrance = "sweep";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spark Donut", "sparkdonut", {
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
    return [{ label: `${this.fmt(item.value)} of ${this.fmt(this.full)}`, color: PALETTE[5].a }];
  }

  override updateHover(): void {
    const cx = snap(this.w * 0.3),
      cy = snap(this.h / 2);
    const dist = Math.hypot(this.mx - cx, this.my - cy);
    const r = Math.max(8, Math.min(this.w * 0.4, this.h) / 2 - 6);
    const lw = fitRingWidth(r, 9);
    this.hoverIdx = dist >= r - lw / 2 - 1 && dist <= r + lw / 2 + 1 ? 0 : -1;
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const cx = snap(this.w * 0.3),
      cy = snap(this.h / 2);
    const r = Math.max(8, Math.min(this.w * 0.4, this.h) / 2 - 6);
    const shown = this.target;
    const frac = clamp(shown / this.full, 0, 1);
    strokeRing(ctx, cx, cy, r, frac, fitRingWidth(r, 9), PALETTE[5].a, this.track);
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(600, 15);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.percent(shown), cx, cy);
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.textFont(400, 11);
    ctx.textAlign = "left";
    const row = this.rows()[0];
    ctx.fillText(
      this.cut(this.options.caption ?? (row.named ? row.label : ""), this.w * 0.46, ctx.font),
      this.w * 0.52,
      cy - 12,
    );
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, 20);
    ctx.fillText(this.short(this.target), this.w * 0.52, cy + 8);
  }
}
