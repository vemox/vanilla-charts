import { ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class BarcodeChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Barcode Chart", "barcodechart", { streamable: false, showStats: false, ...options });
    this.xField = "value";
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
      if (d < 5 && d < bestD) {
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
    const midY = this.h / 2;
    const axis = this.xScale();
    ctx.strokeStyle = this.theme.gridStrong;
    ctx.beginPath();
    ctx.moveTo(PAD.left, midY);
    ctx.lineTo(PAD.left + w, midY);
    ctx.stroke();
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d.color || d._raw.idx != null ? d : { idx: 0 });
      const x = PAD.left + axis.at(d.value) * w;
      ctx.strokeStyle = hov ? col.a : rgba(col.a, 0.7);
      ctx.lineWidth = hov ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(x, midY - 18);
      ctx.lineTo(x, midY + 18);
      ctx.stroke();
    }
    this.drawXAxis(PAD.left, midY + 22, w, axis);
  }
}
