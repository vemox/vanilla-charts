import type { Point } from "../types.ts";
import {
  ChartBase,
  type ChartOptions,
  type TooltipRow,
  arcGap,
  fillWedge,
  layoutArcs,
  maxOf,
  measureText,
  snap,
} from "../core.ts";

type Row = Record<string, any>;

/** Links between groups around a circle. Rows: `{ source, target, value }`. */
export class ChordDiagramChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Chord Diagram", "chord", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    const names = ["Sales", "Support", "Product", "Design", "Ops"];
    this.data = [];
    for (let a = 0; a < names.length; a++)
      for (let b = a + 1; b < names.length; b++)
        if (Math.random() > 0.35)
          this.data.push({ source: names[a], target: names[b], value: Math.round(Math.random() * 40 + 10) });
  }

  override shape(row: Row, index: number): Row {
    const a = this.place("node", row.source, this.options.categories);
    const b = this.place("node", row.target, this.options.categories);
    return { ...super.shape(row, index), a, b, value: Number(row.value ?? 1) };
  }

  get nodes(): string[] {
    return this.names("node");
  }

  override tooltipTitle(item: Row): string {
    return `${item.source} ↔ ${item.target}`;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone({ idx: item.a, color: item.color }).a }];
  }

  /** Circle, arc of each node, and outline of each ribbon. An arc is as long as the node's total. */
  private laid: { rows: Row[]; key: string; value: ReturnType<ChordDiagramChart["compute"]> } | null = null;

  /** Kept between pointer moves. */
  private layout(): ReturnType<ChordDiagramChart["compute"]> {
    const rows = this.rows();
    const key = `${this.w}x${this.h}:${this.font}`;
    if (this.laid?.rows !== rows || this.laid.key !== key)
      this.laid = { rows, key, value: this.compute(rows) };
    return this.laid.value;
  }

  private compute(rows: Row[]) {
    const nodes = this.nodes;
    const widest = maxOf(nodes.map((name) => measureText(this.ctx, this.font, name)));
    const radius = Math.max(12, Math.min(this.h / 2 - 20, this.w / 2 - Math.min(widest, this.w * 0.25) - 16));
    const cx = snap(this.w / 2);
    const cy = snap(this.h / 2);
    const inner = radius - Math.min(12, radius * 0.12);
    const totals = nodes.map(() => 0);
    const size = (d: Row) => (d.value > 0 ? d.value : 0);
    for (const d of rows) {
      totals[d.a] += size(d);
      totals[d.b] += size(d);
    }
    const arcs = layoutArcs(totals, { gap: arcGap(radius, 8) });
    const cursor = nodes.map(() => 0);
    const unit = nodes.map(() => 0);
    for (const arc of arcs) {
      cursor[arc.index] = arc.a0;
      unit[arc.index] = (arc.a1 - arc.a0) / totals[arc.index];
    }
    const spans = rows.map((d) => {
      const take = (node: number): [number, number] => {
        const from = cursor[node];
        cursor[node] = from + size(d) * unit[node];
        return [from, cursor[node]];
      };
      return size(d) > 0 ? { from: take(d.a), to: take(d.b) } : null;
    });
    const r = inner - 3;
    const on = (angle: number): Point => ({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r });
    const ribbons = spans.map((span): Point[] => {
      if (!span) return [];
      const out: Point[] = [];
      const along = (a0: number, a1: number) => {
        const steps = Math.max(2, Math.ceil(((a1 - a0) * r) / 3));
        for (let i = 0; i <= steps; i++) out.push(on(a0 + ((a1 - a0) * i) / steps));
      };
      const across = (a: Point, b: Point) => {
        for (let i = 1; i < 32; i++) {
          const t = i / 32;
          const p = (1 - t) ** 2;
          const q = t ** 2;
          const c = 1 - p - q;
          out.push({ x: p * a.x + c * cx + q * b.x, y: p * a.y + c * cy + q * b.y });
        }
      };
      along(span.from[0], span.from[1]);
      across(on(span.from[1]), on(span.to[0]));
      along(span.to[0], span.to[1]);
      across(on(span.to[1]), on(span.from[0]));
      return out;
    });
    return { cx, cy, radius, inner, arcs, ribbons, nodes };
  }

  override updateHover(): void {
    const { ribbons } = this.layout();
    this.hoverIdx = ribbons.findLastIndex((ribbon) => holds(ribbon, this.mx, this.my));
  }

  override render(): void {
    const { ctx } = this;
    const rows = this.rows();
    ctx.clearRect(0, 0, this.w, this.h);
    const { cx, cy, radius, inner, arcs, ribbons, nodes } = this.layout();
    if (arcs.length === 0) return this.drawEmpty("No values above zero");
    ribbons.forEach((ribbon, i) => {
      if (ribbon.length === 0) return;
      const color = this.tone({ idx: rows[i].a, color: rows[i].color }).a;
      ctx.beginPath();
      ribbon.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = this.wash(color, this.tint(i, 0.5, 0.85, 0.12));
      ctx.fill();
    });
    ctx.font = this.font;
    ctx.textBaseline = "middle";
    for (const arc of arcs) {
      fillWedge(ctx, cx, cy, inner, radius, arc.a0, arc.a1, this.tone({ idx: arc.index }).a);
      const angle = (arc.a0 + arc.a1) / 2;
      const side = Math.cos(angle);
      const x = cx + side * (radius + 9);
      const y = cy + Math.sin(angle) * (radius + 11);
      const room = side > 0.2 ? this.w - x - 2 : side < -0.2 ? x - 2 : 140;
      ctx.fillStyle = this.theme.muted;
      ctx.textAlign = side > 0.2 ? "left" : side < -0.2 ? "right" : "center";
      ctx.fillText(this.cut(nodes[arc.index], room), x, y);
    }
  }
}

/** Is the point inside the polygon? */
function holds(shape: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[i];
    const b = shape[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
