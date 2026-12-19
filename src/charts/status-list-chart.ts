import { ChartBase, PALETTE, clamp, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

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
    const rowH = this.h / this.data.length;
    this.hoverIdx = clamp(Math.floor(this.my / rowH), 0, this.data.length - 1);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const rowH = this.h / this.data.length;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const y = rowH * i + rowH / 2;
      if (hov) {
        ctx.fillStyle = rgba(this.highlight, 0.4);
        ctx.fillRect(0, rowH * i, this.w, rowH);
      }
      const col = d.status === "ok" ? this.theme.good : d.status === "fail" ? this.theme.bad : PALETTE[4].a;
      ctx.beginPath();
      ctx.arc(10, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 11);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(d.label, this.w * 0.6, ctx.font), 22, y);
      ctx.fillStyle = col;
      ctx.font = this.textFont(700, 10);
      ctx.textAlign = "right";
      ctx.fillText(d.status.toUpperCase(), this.w - 8, y);
    }
  }
}
