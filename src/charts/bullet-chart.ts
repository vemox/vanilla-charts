import {
  niceMax,
  clamp,
  ChartBase,
  PALETTE,
  roundRect,
  fitRadius,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class BulletChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Bullet Chart", "bullet", { streamable: false, showStats: false, ...options });
    this.setLegend([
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
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const padLeft = this.gutter(86),
      w = this.w - padLeft - 24,
      h = this.h - PAD.top - PAD.bottom;
    const rowH = h / data.length,
      bandH = rowH * 0.6;
    const i = Math.floor((this.my - PAD.top) / rowH);
    if (i < 0 || i >= data.length) return;
    const cy = PAD.top + rowH * i + rowH / 2;
    if (this.my < cy - bandH / 2 - 3 || this.my > cy + bandH / 2 + 3) return;
    if (this.mx >= padLeft - 2 && this.mx <= padLeft + w + 2) this.hoverIdx = i;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const padLeft = this.gutter(86);
    const w = this.w - padLeft - 24,
      h = this.h - PAD.top - PAD.bottom;
    const rowH = h / this.data.length;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = FONT;
    ctx.fillStyle = this.theme.muted;
    for (let i = 0; i < this.data.length; i++) {
      const cy = PAD.top + rowH * i + rowH / 2;
      ctx.fillText(this.cut(data[i].label, padLeft - 18), padLeft - 12, cy);
    }
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const d = data[i2];
      const cy2 = PAD.top + rowH * i2 + rowH / 2;
      const hov = i2 === this.hoverIdx;
      const bandH = rowH * 0.6;
      const bands: Array<[number, number, string]> = [
        [0, 0.6, this.theme.grid],
        [0.6, 0.85, this.ink(0.1)],
        [0.85, 1, this.ink(0.15)],
      ];
      for (let b = 0; b < bands.length; b++) {
        const bx = padLeft + bands[b][0] * w,
          bw = (bands[b][1] - bands[b][0]) * w;
        ctx.fillStyle = bands[b][2];
        ctx.fillRect(bx, cy2 - bandH / 2, bw, bandH);
      }
      const mh = bandH * 0.38;
      const mw = clamp(d.value / d.max, 0, 1) * w;
      const grad = ctx.createLinearGradient(padLeft, 0, padLeft + mw, 0);
      grad.addColorStop(0, PALETTE[0].a);
      grad.addColorStop(1, PALETTE[0].b);
      ctx.globalAlpha = hov ? 1 : 0.92;
      roundRect(ctx, padLeft, cy2 - mh / 2, Math.max(mw, 0), mh, fitRadius(mw, mh, this.barRadius * 0.75));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (!Number.isFinite(d.target)) continue;
      const tx = padLeft + clamp(d.target / d.max, 0, 1) * w;
      ctx.strokeStyle = this.theme.fg;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tx, cy2 - bandH / 2 - 2);
      ctx.lineTo(tx, cy2 + bandH / 2 + 2);
      ctx.stroke();
    }
  }
}
