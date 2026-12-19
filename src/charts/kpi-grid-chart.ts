import { ChartBase, clamp, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class KpiGridChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "KPI Grid", "kpigrid", { streamable: true, showStats: false, mini: true, ...options });
    this.start();
  }

  override initData(): void {
    const labels = ["Revenue", "Users", "Orders", "Refunds"];
    this.data = [];
    for (let i = 0; i < 4; i++)
      this.data.push({
        label: labels[i],
        value: Math.round(Math.random() * 900 + 100),
        delta: Math.round((Math.random() - 0.4) * 30),
      });
  }

  override addData(): void {
    const data = this.data;

    for (let i = 0; i < this.data.length; i++) {
      data[i].delta = clamp(data[i].delta + (Math.random() - 0.5) * 8, -40, 40);
      data[i].value = Math.max(10, data[i].value * (1 + data[i].delta / 500));
    }
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label:
          this.fmt(item.value) +
          (Number.isFinite(item.delta) ? ` (${item.delta > 0 ? "+" : ""}${Math.round(item.delta)}%)` : ""),
        color: item.delta >= 0 ? this.theme.good : this.theme.bad,
      },
    ];
  }

  override updateHover(): void {
    const cols = this.data.length > 1 ? 2 : 1,
      rows = Math.ceil(this.data.length / cols);
    const cw = this.w / cols,
      ch = this.h / rows;
    const c = clamp(Math.floor(this.mx / cw), 0, cols - 1),
      r = clamp(Math.floor(this.my / ch), 0, rows - 1);
    this.hoverIdx = r * cols + c;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const cols = this.data.length > 1 ? 2 : 1,
      rows = Math.ceil(this.data.length / cols);
    const cw = this.w / cols,
      ch = this.h / rows;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const x0 = (i % cols) * cw,
        y0 = Math.floor(i / cols) * ch;
      if (hov) {
        ctx.fillStyle = rgba(this.highlight, 0.4);
        ctx.fillRect(x0 + 2, y0 + 2, cw - 4, ch - 4);
      }
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(600, 9);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(d.label.toUpperCase(), x0 + 8, y0 + 6);
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(800, 15);
      ctx.fillText(this.short(d.value), x0 + 8, y0 + 18);
      if (!Number.isFinite(d.delta)) continue;
      const up = d.delta >= 0;
      ctx.fillStyle = up ? this.theme.good : this.theme.bad;
      ctx.font = this.textFont(700, 10);
      ctx.fillText(
        (up ? "\u2191" : "\u2193") + " " + Math.abs(Math.round(d.delta)) + "%",
        x0 + 8,
        y0 + ch - 16,
      );
    }
  }
}
