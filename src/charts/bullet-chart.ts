import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  barCorners,
  clamp,
  fillBox,
  niceMax,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** A measure against its target and three bands. Rows: `{ label, value, target, max }`. */
export class BulletChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Bullet Chart", "bullet", { streamable: false, showStats: false, ...options });
    this.fixLegend([
      { label: "Measure", color: "var(--cc-series-1)" },
      { label: "Target", color: "var(--cc-fg)" },
    ]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    const cats = ["Revenue", "Profit", "New users", "Retention"];
    for (let i = 0; i < 4; i++) {
      this.data.push({
        label: cats[i],
        value: Math.round(Math.random() * 70 + 20),
        target: Math.round(Math.random() * 30 + 60),
        max: 100,
      });
    }
  }

  override shape(row: Row, index: number): Row {
    const most =
      row.max ?? this.options.max ?? niceMax(Math.max(Number(row.value) || 0, Number(row.target) || 0));
    return { ...super.shape(row, index), max: most };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const rows = [{ label: "Value: " + this.fmt(item.value), color: PALETTE[0].a }];
    if (Number.isFinite(item.target))
      rows.push({ label: "Target: " + this.fmt(item.target), color: this.theme.fg });
    return rows;
  }

  override updateHover(): void {
    const { top, bottom } = this.pad;
    this.hoverIdx = slotAt(this.my, top, this.h - top - bottom, this.data.length);
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const padLeft = this.gutter(24);
    const w = this.w - padLeft - 16,
      h = this.h - PAD.top - PAD.bottom;
    const rowH = h / this.data.length;
    this.drawRowNames(
      padLeft,
      PAD.top,
      h,
      data.map((d: Row) => d.label),
    );
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const d = data[i2];
      const cy2 = PAD.top + rowH * i2 + rowH / 2;

      const bandH = rowH * 0.6;
      const bands: Array<[number, number, string]> = [
        [0, 0.6, this.ink(0.16)],
        [0.6, 0.85, this.ink(0.1)],
        [0.85, 1, this.ink(0.05)],
      ];
      for (let b = 0; b < bands.length; b++) {
        const bx = padLeft + bands[b][0] * w,
          bw = (bands[b][1] - bands[b][0]) * w;
        ctx.fillStyle = bands[b][2];
        fillBox(ctx, bx, cy2 - bandH / 2, bw, bandH);
      }
      const mh = bandH * 0.38;
      const mw = clamp(d.value / d.max, 0, 1) * w * this.growth;
      ctx.globalAlpha = this.focus(i2);
      roundRect(
        ctx,
        padLeft,
        cy2 - mh / 2,
        Math.max(mw, 0),
        mh,
        barCorners(mw, mh, this.barRadius * 0.75, "right"),
      );
      ctx.fillStyle = this.pale(PALETTE[0].a, 0);
      if (this.strength(0) > 0) ctx.fill();
      ctx.globalAlpha = 1;
      if (!Number.isFinite(d.target) || this.strength(1) === 0) continue;
      const tx = padLeft + clamp(d.target / d.max, 0, 1) * w;
      this.rule(
        tx - 1,
        cy2 - bandH * 0.36,
        tx - 1,
        cy2 + bandH * 0.36,
        this.pale(this.theme.fg, 1),
        this.css.targetWidth,
      );
    }
  }
}
