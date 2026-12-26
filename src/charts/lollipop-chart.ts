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

/** A bar chart reduced to a stem and a dot. Rows: `{ label, value }`. */
export class LollipopChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Lollipop Chart", "lollipop", { streamable: false, ...options });
    this.labelMode = "slot";
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 8; i++)
      this.data.push({ label: "Item " + (i + 1), value: Math.round(Math.random() * 80 + 20) });
  }

  override statValues(): number[] {
    const data = this.rows();
    return data.map((d: Row) => d.value);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: PALETTE[0].a }];
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    this.hoverIdx = slotAt(this.mx, left, this.w - left - right, this.data.length);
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
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(data.map((d: Row) => d.value));
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const slot = w / this.data.length;
    const col = PALETTE[0];
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + slot * i + slot / 2;
      const y = PAD.top + h - axis.at(data[i].value) * h;
      if (!Number.isFinite(y)) continue;
      const zero = PAD.top + h - axis.inside(0) * h;
      ctx.globalAlpha = this.focus(i);
      this.rule(x, zero, x, y, col.a);
      this.dot(crisp(x - 1, 2), y, 6, col.a);
      ctx.globalAlpha = 1;
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
