import { ChartBase, type ChartOptions, type TooltipRow, clamp, fillBox, rgba } from "../core.ts";

type Row = Record<string, any>;

/** Four numbers with their change. Rows: `{ label, value, delta }`. */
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

  private grid(): { cols: number; rows: number; ch: number } {
    const cols = this.data.length > 1 ? 2 : 1;
    const { shown, size } = this.fitRows(38, Math.ceil(this.data.length / cols));
    return { cols, rows: shown, ch: size };
  }

  override updateHover(): void {
    const { cols, rows, ch } = this.grid();
    const cw = this.w / cols;
    if (this.my > rows * ch) {
      this.hoverIdx = -1;
      return;
    }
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
    const { cols, rows, ch } = this.grid();
    const cw = this.w / cols;
    const shown = Math.min(data.length, rows * cols);
    this.drawMore(data.length - shown, 10);
    this.rule(cw, 6, cw, rows * ch - 6, this.theme.grid);
    for (let r = 1; r < rows; r++) this.rule(0, r * ch, this.w, r * ch, this.theme.grid);
    for (let i = 0; i < shown; i++) {
      const d = data[i];
      const x0 = (i % cols) * cw,
        y0 = Math.floor(i / cols) * ch;
      if (this.lit(i) > 0) {
        ctx.fillStyle = rgba(this.highlight, 0.4 * this.lit(i));
        fillBox(ctx, x0 + 2, y0 + 2, cw - 4, ch - 4);
      }
      const y = y0 + ch / 2;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(500, 11.5);
      ctx.fillText(this.cut(d.label, cw - 20, ctx.font), x0 + 10, y - 6);
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(700, 18);
      const text = this.short(d.value);
      ctx.fillText(text, x0 + 10, y + 15);
      if (!Number.isFinite(d.delta)) continue;
      const after = x0 + 18 + ctx.measureText(text).width;
      const up = d.delta >= 0;
      ctx.fillStyle = up ? this.theme.good : this.theme.bad;
      ctx.font = this.textFont(600, 11.5);
      ctx.fillText((up ? "\u2191" : "\u2193") + " " + Math.abs(Math.round(d.delta)) + "%", after, y + 15);
    }
  }
}
