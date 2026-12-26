import { ChartBase, type ChartOptions, PALETTE, type TooltipRow, fillBox, rgba, slotAt } from "../core.ts";

type Row = Record<string, any>;

/** Services and their state. Rows: `{ label, status }`. */
export class StatusListChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Status List", "statuslist", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [
      ["API", "ok"],
      ["Database", "ok"],
      ["Cache", "warn"],
      ["Queue", "ok"],
      ["CDN", "fail"],
    ].map(([label, status]) => ({ label, status }));
  }

  /** "ok" is good, "fail" is bad, anything else is a warning. */
  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), status: String(row.status ?? "") };
  }

  override addData(): void {
    const data = this.data;

    const i = Math.floor(Math.random() * this.data.length);
    const r = Math.random();
    data[i].status = r < 0.75 ? "ok" : r < 0.93 ? "warn" : "fail";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const col =
      item.status === "ok" ? this.theme.good : item.status === "fail" ? this.theme.bad : PALETTE[4].a;
    return [{ label: item.status.toUpperCase(), color: col }];
  }

  override updateHover(): void {
    const { shown, size } = this.fitRows(16);
    this.hoverIdx = slotAt(this.my, 0, shown * size, shown);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const { shown, size: rowH } = this.fitRows(16);
    this.drawMore(data.length - shown, 8);
    for (let i = 0; i < shown; i++) {
      const d = data[i];
      const y = rowH * i + rowH / 2;
      if (i > 0) this.rule(0, rowH * i, this.w, rowH * i, this.theme.grid);
      if (this.lit(i) > 0) {
        ctx.fillStyle = rgba(this.highlight, 0.4 * this.lit(i));
        fillBox(ctx, 0, rowH * i, this.w, rowH);
      }
      const col = d.status === "ok" ? this.theme.good : d.status === "fail" ? this.theme.bad : PALETTE[4].a;
      this.dot(12, y, 4, col, 0);
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(500, 12);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(d.label, this.w * 0.6, ctx.font), 24, y);
      ctx.fillStyle = col;
      ctx.font = this.textFont(600, 11);
      ctx.textAlign = "right";
      ctx.fillText(d.status.toUpperCase(), this.w - 8, y);
    }
  }
}
