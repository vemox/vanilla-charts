import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  barCorners,
  clamp,
  fitRadius,
  roundRect,
} from "../core.ts";

type Row = Record<string, any>;

/** The first row's `value` against its `target`, on a scale of `max` (default 100). */
export class SparkBulletChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spark Bullet", "sparkbullet", { showStats: false, mini: true, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [
      {
        label: "Quota",
        value: Math.round(Math.random() * 70 + 15),
        target: Math.round(Math.random() * 30 + 60),
      },
    ];
  }

  override addData(): void {
    this.data[0].value = Math.round(clamp(this.data[0].value + (Math.random() - 0.5) * 16, 5, 98));
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const rows: TooltipRow[] = [{ label: this.fmt(item.value), color: PALETTE[0].a }];
    if (Number.isFinite(item.target))
      rows.push({ label: `Target ${this.fmt(item.target)}`, color: this.theme.fg });
    return rows;
  }

  override updateHover(): void {
    this.hoverIdx = this.my > this.h * 0.3 && this.my < this.h * 0.8 ? 0 : -1;
  }

  override render(): void {
    const { ctx } = this;
    const row = this.rows()[0];
    const full = Number(row.max) > 0 ? Number(row.max) : this.full;
    const y = this.h / 2 + 4;
    const bandH = this.h * 0.4;
    const w = this.w - 4;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.fillStyle = this.track;
    roundRect(ctx, 2, y - bandH / 2, w, bandH, fitRadius(w, bandH, this.barRadius));
    ctx.fill();
    const size = clamp(row.value / full, 0, 1) * w;
    roundRect(
      ctx,
      2,
      y - bandH * 0.25,
      size,
      bandH * 0.5,
      barCorners(size, bandH * 0.5, this.barRadius * 0.75, "right"),
    );
    ctx.fillStyle = PALETTE[0].a;
    ctx.fill();
    if (Number.isFinite(row.target)) {
      const x = 2 + clamp(row.target / full, 0, 1) * w;
      this.rule(x - 1, y - bandH * 0.38, x - 1, y + bandH * 0.38, this.theme.fg, this.css.targetWidth);
    }
    const font = this.textFont(600, 13);
    ctx.fillStyle = this.theme.fg;
    ctx.font = font;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      this.cut(`${this.short(row.value)}${row.named ? ` ${row.label}` : ""}`, w, font),
      2,
      y - bandH / 2 - 5,
    );
  }
}
