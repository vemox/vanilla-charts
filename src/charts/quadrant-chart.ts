import { ChartBase, type ChartOptions, type Entrance, REACH, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

/** Items placed in four fields by two scores. Rows: `{ x, y, label }`. */
export class QuadrantChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Quadrant Chart", "quadrant", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 18; i++)
      this.data.push({
        x: Math.random() * 100,
        y: Math.random() * 100,
        label: "Item " + (i + 1),
      });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `X ${this.fmt(item.x)}, Y ${this.fmt(item.y)}`, color: this.shade(item).a }];
  }

  /** Dots of one quadrant share a color, unless the rows bring colors or slots of their own. */
  private shade(row: Row): { a: string; b: string } {
    if (row.color || row._raw.idx != null) return this.tone(row);
    const right = this.xScale().at(row.x) >= 0.5;
    const top = this.yScale().at(row.y) >= 0.5;
    return this.tone({ idx: top ? (right ? 0 : 1) : right ? 2 : 4 });
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const ax = this.xScale(),
      ay = this.yScale();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + ax.at(data[i].x) * w,
        y = PAD.top + h - ay.at(data[i].y) * h;
      const d = Math.hypot(this.mx - x, this.my - y);
      if (d < REACH && d < bestD) {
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
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const ax = this.xScale(),
      ay = this.yScale();
    this.drawYAxis(PAD.left, PAD.top, w, h, ay);
    this.drawXAxis(PAD.left, PAD.top + h, w, ax);
    this.rule(PAD.left + w / 2, PAD.top, PAD.left + w / 2, PAD.top + h, this.theme.hairline);
    this.rule(PAD.left, PAD.top + h / 2, PAD.left + w, PAD.top + h / 2, this.theme.hairline);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const x = PAD.left + ax.at(d.x) * w;
      const y = PAD.top + h - ay.at(d.y) * h;
      if (!Number.isFinite(x + y)) continue;
      ctx.globalAlpha = this.focus(i);
      this.dot(x, y, 5.5, this.shade(d).a);
      ctx.globalAlpha = 1;
    }
  }
}
