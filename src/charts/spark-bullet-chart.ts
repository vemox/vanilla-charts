import {
  ChartBase,
  PALETTE,
  clamp,
  fitRadius,
  roundRect,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

/** The first row's `value` against its `target`, on a scale of `max` (default 100). */
export class SparkBulletChart extends ChartBase<Row> {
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
    const w = this.w - 12;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.fillStyle = this.track;
    roundRect(ctx, 6, y - bandH / 2, w, bandH, fitRadius(w, bandH, this.barRadius));
    ctx.fill();
    const size = clamp(row.value / full, 0, 1) * w;
    const fill = ctx.createLinearGradient(6, 0, 6 + size, 0);
    fill.addColorStop(0, PALETTE[0].a);
    fill.addColorStop(1, PALETTE[0].b);
    roundRect(
      ctx,
      6,
      y - bandH * 0.3,
      size,
      bandH * 0.6,
      fitRadius(size, bandH * 0.6, this.barRadius * 0.75),
    );
    ctx.fillStyle = fill;
    ctx.fill();
    if (Number.isFinite(row.target)) {
      const x = 6 + clamp(row.target / full, 0, 1) * w;
      ctx.strokeStyle = this.theme.fg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - bandH * 0.55);
      ctx.lineTo(x, y + bandH * 0.55);
      ctx.stroke();
    }
    const font = this.textFont(700, 12);
    ctx.fillStyle = this.theme.fg;
    ctx.font = font;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      this.cut(`${this.short(row.value)}${row.named ? ` ${row.label}` : ""}`, w, font),
      6,
      y - bandH / 2 - 5,
    );
  }
}
