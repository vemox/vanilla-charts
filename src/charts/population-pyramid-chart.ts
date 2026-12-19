import {
  ChartBase,
  PALETTE,
  roundRect,
  bandLayout,
  fitRadius,
  maxOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class PopulationPyramidChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Population Pyramid", "poppyramid", { streamable: false, showStats: false, ...options });
    this.nameSeries(["Male", "Female"], [6, 5]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    const groups = ["0-9", "10-19", "20-29", "30-39", "40-49", "50-59", "60-69", "70+"];
    for (let i = 0; i < groups.length; i++)
      this.data.push({
        label: groups[i],
        values: [Math.round(Math.random() * 40 + 10), Math.round(Math.random() * 40 + 10)],
      });
  }

  override shape(row: Row, index: number): Row {
    const [left, right] = [0, 1].map((i) => Math.max(0, Number(row.values?.[i]) || 0));
    return { ...super.shape(row, index), left, right };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: this.series[0] + ": " + this.fmt(item.left), color: PALETTE[6].a },
      { label: this.series[1] + ": " + this.fmt(item.right), color: PALETTE[5].a },
    ];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const cx = this.w / 2,
      w = (this.w - PAD.left - PAD.right) / 2,
      h = this.h - PAD.top - PAD.bottom;
    const band = bandLayout(h, data.length, 0.62);
    if (!(band.slot > 0)) return;
    const maxV = maxOf(data.map((d: Row) => Math.max(d.left, d.right))) * 1.15 || 1;
    const i = Math.floor((this.my - PAD.top) / band.slot);
    if (i < 0 || i >= data.length) return;
    const cy = PAD.top + band.slot * i + band.slot / 2;
    if (this.my < cy - band.size / 2 - 2 || this.my > cy + band.size / 2 + 2) return;
    const mw = (data[i].left / maxV) * (w - 30),
      fw = (data[i].right / maxV) * (w - 30);
    const onM = mw > 0.5 && this.mx >= cx - 30 - mw - 2 && this.mx <= cx - 28;
    const onF = fw > 0.5 && this.mx >= cx + 28 && this.mx <= cx + 30 + fw + 2;
    if (onM || onF) this.hoverIdx = i;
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
    const cx = this.w / 2;
    const w = (this.w - PAD.left - PAD.right) / 2;
    const h = this.h - PAD.top - PAD.bottom;
    const band = bandLayout(h, this.data.length, 0.62);
    const maxV = maxOf(data.map((d: Row) => Math.max(d.left, d.right))) * 1.15 || 1;
    const colM = PALETTE[6],
      colF = PALETTE[5];
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = FONT;
    ctx.fillStyle = this.theme.muted;
    for (let i = 0; i < this.data.length; i++) {
      const cy = PAD.top + band.slot * i + band.slot / 2;
      const hov = i === this.hoverIdx;
      ctx.fillStyle = this.theme.muted;
      ctx.fillText(data[i].label, cx, cy);
      const mw = (data[i].left / maxV) * (w - 30),
        fw = (data[i].right / maxV) * (w - 30);
      const bh = band.size;
      ctx.globalAlpha = hov ? 1 : 0.88;
      if (mw > 0.5) {
        const gradM = ctx.createLinearGradient(cx - 30 - mw, 0, cx - 30, 0);
        gradM.addColorStop(0, colM.b);
        gradM.addColorStop(1, colM.a);
        roundRect(ctx, cx - 30 - mw, cy - bh / 2, mw, bh, fitRadius(mw, bh, this.barRadius));
        ctx.fillStyle = gradM;
        ctx.fill();
      }
      if (fw > 0.5) {
        const gradF = ctx.createLinearGradient(cx + 30, 0, cx + 30 + fw, 0);
        gradF.addColorStop(0, colF.a);
        gradF.addColorStop(1, colF.b);
        roundRect(ctx, cx + 30, cy - bh / 2, fw, bh, fitRadius(fw, bh, this.barRadius));
        ctx.fillStyle = gradF;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
}
