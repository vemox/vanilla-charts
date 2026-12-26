import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  cellBox,
  mixColor,
  pointInCell,
  roundRect,
} from "../core.ts";

type Row = Record<string, any>;

/** Labelled cells shaded by value. Rows: `{ row, column, value }`. */
export class MatrixChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Matrix", "matrixchart", { streamable: false, showStats: false, ...options });
    this.yField = "v";
    this.start();
  }

  override initData(): void {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
    const parts = ["Morning", "Midday", "Afternoon", "Evening"];
    this.data = days.flatMap((row) =>
      parts.map((column) => ({ row, column, value: Math.round(Math.random() * 100) })),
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
    return `${this.names("row")[item.r]}, ${this.names("column")[item.c]}`;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.v), color: PALETTE[0].a }];
  }

  override updateHover(): void {
    const { rows, cols } = this.size();
    const padLeft = this.gutter(60, rows),
      padTop = 10;
    const w = this.w - padLeft - 10,
      h = this.h - padTop - 26;
    if (!(w > 0) || !(h > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const cw = w / cols.length,
      ch = h / rows.length;
    const c = Math.floor((this.mx - padLeft) / cw);
    const r = Math.floor((this.my - padTop) / ch);
    if (
      c < 0 ||
      r < 0 ||
      c >= cols.length ||
      r >= rows.length ||
      !pointInCell(this.mx, this.my, padLeft + c * cw, padTop + r * ch, cw, ch)
    ) {
      this.hoverIdx = -1;
      return;
    }
    this.hoverIdx = this.rows().findIndex((row) => row.r === r && row.c === c);
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const { rows, cols } = this.size();
    const padLeft = this.gutter(60, rows),
      padTop = 10;
    const axis = this.yScale();
    const w = this.w - padLeft - 10,
      h = this.h - padTop - 26;
    const cw = w / cols.length,
      ch = h / rows.length;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const x = padLeft + d.c * cw,
        y = padTop + d.r * ch;
      if (!Number.isFinite(d.v)) continue;
      const t = axis.inside(d.v);
      const box = cellBox(x, y, cw, ch);
      roundRect(ctx, box.x, box.y, box.w, box.h, box.r);
      const fill = mixColor(this.theme.marker, PALETTE[0].a, 0.16 + t * 0.84);
      ctx.fillStyle = fill;
      ctx.fill();
      this.outline(i);
      if (cw > 36) {
        ctx.fillStyle = this.textOn(fill);
        ctx.font = this.textFont(600, 11);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        this.cellText(x + cw / 2, () => ctx.fillText(this.short(d.v), x + cw / 2, y + ch / 2));
      }
    }
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let r2 = 0; r2 < rows.length; r2++)
      ctx.fillText(this.cut(rows[r2], padLeft - 14), padLeft - 8, padTop + r2 * ch + ch / 2);
    this.drawXLabels(padLeft, padTop + h, w, cols, "slot");
  }
}
