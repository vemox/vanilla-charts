import { ChartBase, type ChartOptions, type Entrance, type TooltipRow, REACH } from "../core.ts";

type Row = Record<string, any>;

/** Every value as one thin line on a scale. Rows: `{ value }`. */
export class BarcodeChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Barcode Chart", "barcodechart", { streamable: false, showStats: false, ...options });
    this.xField = "value";
    if (options?.padding?.left == null) this.pad.left = 16;
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 70; i++) this.data.push({ value: Math.random() * 100 });
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "Value";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item.color ? item : { idx: 0 }).a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right;
    const axis = this.xScale();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + axis.at(data[i].value) * w;
      const d = Math.abs(this.mx - x);
      if (d < REACH && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right;
    const reach = Math.round(Math.min(56, this.h * 0.28));
    const midY = Math.round(this.h / 2) - 10;
    const axis = this.xScale();
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const col = this.tone(d.color || d._raw.idx != null ? d : { idx: 0 });
      const x = PAD.left + axis.at(d.value) * w;
      ctx.globalAlpha = this.focus(i, 0.25);
      this.rule(x, midY - reach, x, midY + reach, col.a);
    }
    ctx.globalAlpha = 1;
    this.rule(PAD.left, midY + reach, PAD.left + w, midY + reach, this.theme.gridStrong);
    this.drawXAxis(PAD.left, midY + reach, w, axis);
  }
}
