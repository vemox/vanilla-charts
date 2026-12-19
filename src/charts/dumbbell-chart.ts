import { ChartBase, PALETTE, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class DumbbellChart extends ChartBase<Row> {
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
    return [
      { label: this.series[0] + ": " + this.fmt(item.before), color: PALETTE[3].a },
      { label: this.series[1] + ": " + this.fmt(item.after), color: PALETTE[2].a },
    ];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const padLeft = this.gutter(70),
      w = this.w - padLeft - 24,
      h = this.h - PAD.top - PAD.bottom;
    const rowH = h / data.length;
    const all = [];
    for (let i = 0; i < data.length; i++) {
      all.push(data[i].before, data[i].after);
    }
    const axis = this.valueScale(all, 1.15);
    const iRow = Math.floor((this.my - PAD.top) / rowH);
    for (let k = iRow - 1; k <= iRow + 1; k++) {
      if (k < 0 || k >= data.length) continue;
      const cy = PAD.top + rowH * k + rowH / 2;
      const x1 = padLeft + axis.at(data[k].before) * w,
        x2 = padLeft + axis.at(data[k].after) * w;
      const onDot = Math.hypot(this.mx - x1, this.my - cy) < 9 || Math.hypot(this.mx - x2, this.my - cy) < 9;
      const onBar =
        Math.abs(this.my - cy) < 4 && this.mx >= Math.min(x1, x2) - 2 && this.mx <= Math.max(x1, x2) + 2;
      if (onDot || onBar) {
        this.hoverIdx = k;
        return;
      }
    }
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
    const padLeft = this.gutter(70);
    const w = this.w - padLeft - 24,
      h = this.h - PAD.top - PAD.bottom;
    const rowH = h / this.data.length;
    const all = [];
    for (let i = 0; i < this.data.length; i++) {
      all.push(data[i].before, data[i].after);
    }
    const axis = this.valueScale(all, 1.15);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = FONT;
    ctx.fillStyle = this.theme.muted;
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const cy = PAD.top + rowH * i2 + rowH / 2;
      ctx.fillText(this.cut(data[i2].label, padLeft - 18), padLeft - 12, cy);
    }
    this.drawXAxis(padLeft, PAD.top + h, w, axis);
    const colB = PALETTE[3],
      colA = PALETTE[2];
    for (let i3 = 0; i3 < this.data.length; i3++) {
      const d = data[i3];
      const cy2 = PAD.top + rowH * i3 + rowH / 2;
      const hov = i3 === this.hoverIdx;
      const x1 = padLeft + axis.at(d.before) * w,
        x2 = padLeft + axis.at(d.after) * w;
      ctx.strokeStyle = this.theme.hairline;
      ctx.lineWidth = hov ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(x1, cy2);
      ctx.lineTo(x2, cy2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x1, cy2, hov ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = colB.a;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x2, cy2, hov ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = colA.a;
      ctx.fill();
    }
  }
}
