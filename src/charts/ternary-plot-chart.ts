import { ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class TernaryPlotChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Ternary Plot", "ternaryplot", { streamable: false, showStats: false, ...options });
    this.nameSeries(["A", "B", "C"]);
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 40 }, () => {
      const [a, b, c] = [Math.random(), Math.random(), Math.random()];
      return { values: [Math.round(a * 100), Math.round(b * 100), Math.round(c * 100)] };
    });
  }

  /** Three amounts per row, drawn as shares of their sum. */
  override shape(row: Row, index: number): Row {
    const [a, b, c] = [0, 1, 2].map((i) => Math.max(0, Number(row.values?.[i]) || 0));
    const sum = a + b + c || 1;
    return { ...super.shape(row, index), a: a / sum, b: b / sum, c: c / sum };
  }

  /** The corners carry the names. */
  override legendNames(): string[] {
    return [];
  }

  private triangle() {
    const size = Math.min(this.w, this.h) - 50;
    const cx = this.w / 2,
      topY = (this.h - size * 0.87) / 2;
    const p1 = { x: cx, y: topY };
    const p2 = { x: cx - size / 2, y: topY + size * 0.87 };
    const p3 = { x: cx + size / 2, y: topY + size * 0.87 };
    return { p1: p1, p2: p2, p3: p3 };
  }

  private toXY(a: any, b: any, c: any) {
    const tri = this.triangle();
    return { x: a * tri.p1.x + b * tri.p2.x + c * tri.p3.x, y: a * tri.p1.y + b * tri.p2.y + c * tri.p3.y };
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [item.a, item.b, item.c].map((share, i) => ({
      label: `${this.series[i]}: ${Math.round(share * 100)}%`,
      color: this.dot(item),
    }));
  }

  private dot(row: Row): string {
    return this.tone(row.color || row._raw.idx != null ? row : { idx: 0 }).a;
  }

  override updateHover(): void {
    const data = this.rows();

    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const pt = this.toXY(d.a, d.b, d.c);
      const dist = Math.hypot(this.mx - pt.x, this.my - pt.y);
      if (dist < 7 && dist < bestD) {
        bestD = dist;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const tri = this.triangle();
    ctx.strokeStyle = this.theme.hairline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tri.p1.x, tri.p1.y);
    ctx.lineTo(tri.p2.x, tri.p2.y);
    ctx.lineTo(tri.p3.x, tri.p3.y);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = this.theme.grid;
    for (let g = 1; g < 5; g++) {
      const t = g / 5;
      const l1a = this.toXY(1 - t, t, 0),
        l1b = this.toXY(1 - t, 0, t);
      ctx.beginPath();
      ctx.moveTo(l1a.x, l1a.y);
      ctx.lineTo(l1b.x, l1b.y);
      ctx.stroke();
      const l2a = this.toXY(t, 1 - t, 0),
        l2b = this.toXY(0, 1 - t, t);
      ctx.beginPath();
      ctx.moveTo(l2a.x, l2a.y);
      ctx.lineTo(l2b.x, l2b.y);
      ctx.stroke();
      const l3a = this.toXY(t, 0, 1 - t),
        l3b = this.toXY(0, t, 1 - t);
      ctx.beginPath();
      ctx.moveTo(l3a.x, l3a.y);
      ctx.lineTo(l3b.x, l3b.y);
      ctx.stroke();
    }
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.textFont(600, 11);
    ctx.textAlign = "center";
    ctx.fillText(this.series[0], tri.p1.x, tri.p1.y - 10);
    ctx.textAlign = "right";
    ctx.fillText(this.series[1], tri.p2.x - 6, tri.p2.y + 4);
    ctx.textAlign = "left";
    ctx.fillText(this.series[2], tri.p3.x + 6, tri.p3.y + 4);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.dot(d);
      const pt = this.toXY(d.a, d.b, d.c);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, hov ? 7 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col, hov ? 1 : 0.75);
      ctx.fill();
    }
  }
}
