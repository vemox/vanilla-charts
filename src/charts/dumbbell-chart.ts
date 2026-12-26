import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  crisp,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Two values per item, joined to show the gap. Rows: `{ label, values }`. */
export class DumbbellChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Dumbbell Chart", "dumbbell", { streamable: false, showStats: false, ...options });
    this.nameSeries(["Before", "After"], [3, 2]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 6; i++) {
      const before = Math.round(Math.random() * 60 + 20);
      this.data.push({
        label: "Item " + (i + 1),
        values: [before, Math.max(2, Math.round(before + (Math.random() - 0.3) * 40))],
      });
    }
  }

  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), before: row.values?.[0], after: row.values?.[1] };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.unhidden([
      { label: this.series[0] + ": " + this.fmt(item.before), color: PALETTE[3].a },
      { label: this.series[1] + ": " + this.fmt(item.after), color: PALETTE[2].a },
    ]);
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
    const all = [];
    for (let i = 0; i < this.data.length; i++) {
      all.push(data[i].before, data[i].after);
    }
    const axis = this.valueScale(all);
    this.drawRowNames(
      padLeft,
      PAD.top,
      h,
      data.map((d: Row) => d.label),
    );
    this.drawXGrid(padLeft, PAD.top, w, h, axis);
    this.drawXAxis(padLeft, PAD.top + h, w, axis);
    const radius = Math.min(6, Math.max(1.5, rowH * 0.42));
    const colors = [this.pale(PALETTE[3].a, 0), this.pale(PALETTE[2].a, 1)];
    const weak = this.strength(0) < this.strength(1) ? 0 : 1;
    const stem = this.pale(this.theme.muted, weak);
    for (let i3 = 0; i3 < this.data.length; i3++) {
      const d = data[i3];
      const cy2 = PAD.top + rowH * i3 + rowH / 2;
      const x1 = padLeft + axis.at(d.before) * w,
        x2 = padLeft + axis.at(d.after) * w;
      ctx.globalAlpha = this.focus(i3);
      if (this.strength(weak) > 0) this.rule(x1, cy2, x2, cy2, stem);
      const y = crisp(cy2, 3);
      this.inOrder(2, (s) => this.dot(s === 0 ? x1 : x2, y, radius, colors[s]));
      ctx.globalAlpha = 1;
    }
  }
}
