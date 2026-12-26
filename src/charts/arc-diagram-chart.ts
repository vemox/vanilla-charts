import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  maxOf,
  mixColor,
  REACH,
} from "../core.ts";

type Row = Record<string, any>;

/** Links between items on one line. Rows: `{ source, target, value }`. */
export class ArcDiagramChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Arc Diagram", "arcdiagram", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const names = ["Ana", "Ben", "Cleo", "Dan", "Eva", "Finn", "Gus", "Hana", "Ivo"];
    this.data = [];
    for (let i = 0; i < 12; i++) {
      const a = Math.floor(Math.random() * names.length);
      const b = (a + 1 + Math.floor(Math.random() * (names.length - 1))) % names.length;
      this.data.push({ source: names[a], target: names[b], value: Math.round(Math.random() * 80 + 20) });
    }
    this.sampleNames = names;
  }

  override shape(row: Row, index: number): Row {
    const given = this.options.categories ?? this.sampleNames;
    const a = this.place("node", row.source, given);
    const b = this.place("node", row.target, given);
    return {
      ...super.shape(row, index),
      a: Math.min(a, b),
      b: Math.max(a, b),
      value: Number(row.value ?? 1),
    };
  }

  get nodes(): string[] {
    return this.names("node");
  }

  override tooltipTitle(item: Row): string {
    return `${item.source} ↔ ${item.target}`;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone({ idx: item.a }).a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right;
    const nodes = this.nodes;
    const n = nodes.length;
    const last = Math.max(1, n - 1);
    const y = Math.round(this.h - 34);
    const maxRy = y - 8;
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const x1 = PAD.left + (data[i].a / last) * w,
        x2 = PAD.left + (data[i].b / last) * w;
      const midx = (x1 + x2) / 2,
        r = (x2 - x1) / 2;
      if (r < 2) continue;
      const ry = Math.min(r, maxRy);
      const dx = (this.mx - midx) / r,
        dy = (this.my - y) / ry;
      const dist = Math.abs(Math.hypot(dx, dy) - 1) * Math.min(r, ry);
      if (this.my <= y && dist < REACH / 2 && dist < bestD) {
        bestD = dist;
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
    const w = this.w - PAD.left - PAD.right;
    const nodes = this.nodes;
    const n = nodes.length;
    const last = Math.max(1, n - 1);
    const y = Math.round(this.h - 34);
    const maxRy = y - 8;
    const most = maxOf(data.map((d: Row) => d.value)) || 1;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const x1 = PAD.left + (d.a / last) * w,
        x2 = PAD.left + (d.b / last) * w;
      const midx = (x1 + x2) / 2,
        r = (x2 - x1) / 2;
      const ry = Math.min(r, maxRy);
      if (!(r >= 0) || !(ry >= 0)) continue;
      ctx.beginPath();
      ctx.ellipse(midx, y, r, ry, 0, Math.PI, 0, false);
      ctx.strokeStyle = mixColor(this.theme.marker, PALETTE[0].a, this.tint(i, 0.6, 1, 0.2));
      ctx.lineWidth = this.css.ruleWidth * (1 + (Math.max(0, d.value) / most) * 1.5);
      ctx.stroke();
    }
    for (let j = 0; j < n; j++) {
      const x = PAD.left + (j / last) * w;
      const col = this.tone({ idx: j });
      this.dot(x, y, 5, col.a);
    }
    this.drawXLabels(PAD.left, y + 4, w, nodes, "point");
  }
}
