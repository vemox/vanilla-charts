import {
  ChartBase,
  rgba,
  roundRect,
  cellBox,
  pointInCell,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class HeatmapChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Heatmap", "heatmap", { streamable: false, showStats: false, ...options });
    this.yField = "v";
    this.start();
  }

  override initData(): void {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    this.data = days.flatMap((row) =>
      months.map((column) => ({ row, column, value: Math.round(Math.random() * 100) })),
    );
  }

  override shape(row: Row, index: number): Row {
    const r = this.place("row", row.row ?? row.r, this.options.categories ?? this.sampleNames);
    const c = this.place("column", row.column ?? row.c, this.options.columns);
    return { ...super.shape(row, index), r, c, v: Number(row.value ?? row.v) };
  }

  private size(): { rows: string[]; cols: string[] } {
    return { rows: this.names("row"), cols: this.names("column") };
  }

  override tooltipTitle(item: Row): string {
    return `${this.names("column")[item.c]}, ${this.names("row")[item.r]}`;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.v), color: this.heatStop(this.yScale().inside(item.v)) }];
  }

  override updateHover(): void {
    const PAD = this.pad;
    this.hit = null;
    const { rows, cols } = this.size();
    const left = this.gutter(PAD.left, rows);
    const w = this.w - left - 16,
      h = this.h - PAD.top - PAD.bottom;
    if (
      this.mx < left ||
      this.my < PAD.top ||
      this.mx > left + w ||
      this.my > PAD.top + h ||
      !(w > 0) ||
      !(h > 0)
    ) {
      this.hoverIdx = -1;
      return;
    }
    const cw = w / cols.length,
      ch = h / rows.length;
    const c = Math.floor((this.mx - left) / cw);
    const r = Math.floor((this.my - PAD.top) / ch);
    if (
      c < 0 ||
      r < 0 ||
      c >= cols.length ||
      r >= rows.length ||
      !pointInCell(this.mx, this.my, left + c * cw, PAD.top + r * ch, cw, ch)
    ) {
      this.hoverIdx = -1;
      return;
    }
    this.hoverIdx = this.rows().findIndex((row) => row.r === r && row.c === c);
    if (this.hoverIdx < 0) return;
    this.hit = {
      datum: this.data[this.hoverIdx],
      sourceIndex: this.hoverIdx,
      markType: "cell",
      distancePx: 0,
      anchorX: left + (c + 0.5) * cw,
      anchorY: PAD.top + (r + 0.5) * ch,
    };
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const { rows, cols } = this.size();
    const left = this.gutter(PAD.left, rows);
    const axis = this.yScale();
    const w = this.w - left - 16,
      h = this.h - PAD.top - PAD.bottom;
    const cw = w / cols.length,
      ch = h / rows.length;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      if (!Number.isFinite(d.v)) continue;
      const t = axis.inside(d.v);
      const x = left + d.c * cw,
        y = PAD.top + d.r * ch;
      const col = this.heatStop(t);
      const alpha = 0.25 + t * 0.7;
      const hov = i === this.hoverIdx;
      const box = cellBox(x, y, cw, ch);
      roundRect(ctx, box.x, box.y, box.w, box.h, box.r);
      ctx.fillStyle = rgba(col, hov ? Math.min(1, alpha + 0.2) : alpha);
      ctx.fill();
      if (hov) {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = this.theme.fg;
        ctx.stroke();
      }
    }
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    this.drawXLabels(left, PAD.top + h, w, cols, "slot");
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let r = 0; r < rows.length; r++)
      ctx.fillText(this.cut(rows[r], left - 14), left - 8, PAD.top + r * ch + ch / 2);
  }
}
