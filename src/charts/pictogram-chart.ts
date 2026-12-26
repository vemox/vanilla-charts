import { ChartBase, type ChartOptions, PALETTE, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

/** A count out of a hundred people. Rows: `{ label, value }`. */
export class PictogramChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Pictogram", "pictogram", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [{ label: "Returned", value: Math.floor(Math.random() * 60 + 20) }];
  }

  /** First row: `value` out of `max` (the row's, the option, or 100), as 100 icons. */
  private share(): { value: number; total: number; filled: number } {
    const row = this.rows()[0];
    const value = Math.max(0, Number(row?.value) || 0);
    const total = Number(row?.max) > 0 ? Number(row.max) : this.full;
    return { value, total, filled: Math.round(Math.min(1, value / total) * 100) };
  }

  override hoverCount(): number {
    return 100;
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "";
  }

  override tooltipRows(): TooltipRow[] {
    const { value, total, filled } = this.share();
    return [
      { label: `${this.fmt(value)} of ${this.fmt(total)}`, color: PALETTE[0].a },
      { label: `${filled}%` },
    ];
  }

  /** 100 marks in the grid that gives the largest ones. */
  private get grid(): { cols: number; rows: number } {
    let best = { cols: 10, rows: 10 };
    let most = 0;
    for (const cols of [10, 20, 25]) {
      const rows = 100 / cols;
      const size = Math.min((this.w - 20) / cols, (this.h - 48) / rows);
      if (size > most + 0.5) {
        most = size;
        best = { cols, rows };
      }
    }
    return best;
  }

  override updateHover(): void {
    const { cols, rows } = this.grid;
    const size = Math.max(0, Math.min((this.w - 20) / cols, (this.h - 48) / rows));
    const gw = size * cols,
      gh = size * rows;
    const ox = (this.w - gw) / 2,
      oy = (this.h - gh - 24) / 2;
    const c = Math.floor((this.mx - ox) / size),
      r = Math.floor((this.my - oy) / size);
    this.hoverIdx = c >= 0 && c < cols && r >= 0 && r < rows ? r * cols + c : -1;
  }

  private drawIcon(x: any, y: any, s: any, filled: any) {
    const ctx = this.ctx;
    const col = PALETTE[0];
    ctx.beginPath();
    ctx.arc(x + s / 2, y + s * 0.28, s * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = filled ? col.a : this.track;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + s * 0.5, y + s * 0.46);
    ctx.quadraticCurveTo(x + s * 0.15, y + s * 0.5, x + s * 0.2, y + s * 0.92);
    ctx.lineTo(x + s * 0.8, y + s * 0.92);
    ctx.quadraticCurveTo(x + s * 0.85, y + s * 0.5, x + s * 0.5, y + s * 0.46);
    ctx.closePath();
    ctx.fillStyle = filled ? col.a : this.track;
    ctx.fill();
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const { cols, rows } = this.grid;
    const share = this.share();
    const size = Math.max(0, Math.min((this.w - 20) / cols, (this.h - 48) / rows));
    const gw = size * cols,
      gh = size * rows;
    const ox = (this.w - gw) / 2,
      oy = (this.h - gh - 24) / 2;
    for (let i = 0; i < cols * rows; i++) {
      const r = Math.floor(i / cols),
        c = i % cols;
      const filled = i < share.filled;
      this.drawIcon(ox + c * size, oy + r * size, size * 0.9, filled);
    }
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, 13);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      this.options.caption ?? `${this.short(share.value)} of ${this.short(share.total)}`,
      this.w / 2,
      oy + gh + 18,
    );
  }
}
