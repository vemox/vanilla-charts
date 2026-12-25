import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  type TreeNode,
  type TreeRow,
  angleInSpan,
  buildTree,
  fillWedge,
  layoutArcs,
  mixColor,
} from "../core.ts";

interface Arc {
  node: TreeNode;
  /** Top-level ancestor. It sets the color. */
  root: number;
  color?: string;
  a0: number;
  a1: number;
  inner: number;
  outer: number;
}

/** One ring per level. An arc is as wide as its share of the parent. */
export class SunburstChart extends ChartBase<TreeRow> {
  protected override entrance: Entrance = "sweep";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Sunburst Chart", "sunburst", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const groups: Record<string, string[]> = {
      Docs: ["Guides", "API", "Examples"],
      App: ["Login", "Editor"],
      Shop: ["Cart", "Plans", "Invoices"],
    };
    this.data = Object.entries(groups).flatMap(([id, pages]): TreeRow[] => [
      { id },
      ...pages.map((page) => ({ id: page, parent: id, value: Math.round(Math.random() * 40 + 10) })),
    ]);
  }

  private arcs(): Arc[] {
    const roots = buildTree(this.data);
    let depth = 0;
    const measure = (node: TreeNode) => {
      depth = Math.max(depth, node.depth);
      node.children.forEach(measure);
    };
    roots.forEach(measure);
    const outer = Math.max(16, Math.min(this.w, this.h) / 2 - 4);
    const hole = outer * 0.22;
    const ring = (outer - hole) / (depth + 1);
    const out: Arc[] = [];
    const place = (nodes: TreeNode[], start: number, span: number, from: Arc | null) => {
      if (nodes.length === 0 || !(span > 0)) return;
      const inner = hole + nodes[0].depth * ring;
      for (const part of layoutArcs(
        nodes.map((node) => node.value),
        { start, span },
      )) {
        const node = nodes[part.index];
        const arc: Arc = {
          node,
          root: from ? from.root : part.index,
          color: node.color ?? from?.color,
          a0: part.a0,
          a1: part.a1,
          inner,
          outer: inner + ring - 2,
        };
        out.push(arc);
        place(node.children, part.a0, part.a1 - part.a0, arc);
      }
    };
    place(roots, -Math.PI / 2, Math.PI * 2, null);
    return out;
  }

  override hoverCount(): number {
    return this.arcs().length;
  }

  override tooltipTitle(): string {
    return this.arcs()[this.hoverIdx]?.node.label ?? "";
  }

  override tooltipRows(): TooltipRow[] {
    const arc = this.arcs()[this.hoverIdx];
    return arc
      ? [{ label: this.fmt(arc.node.value), color: this.tone({ idx: arc.root, color: arc.color }).a }]
      : [];
  }

  override updateHover(): void {
    const dx = this.mx - this.w / 2;
    const dy = this.my - this.h / 2;
    const reach = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    this.hoverIdx = this.arcs().findIndex(
      (arc) => reach >= arc.inner && reach <= arc.outer && angleInSpan(angle, arc.a0, arc.a1),
    );
  }

  override render(): void {
    const { ctx } = this;
    const cx = this.w / 2;
    const cy = this.h / 2;
    ctx.clearRect(0, 0, this.w, this.h);
    const arcs = this.arcs();
    if (arcs.length === 0) return this.drawEmpty("No values above zero");
    arcs.forEach((arc, i) => {
      const color = this.tone({ idx: arc.root, color: arc.color }).a;
      const fill = mixColor(this.theme.marker, color, Math.max(0.4, 1 - arc.node.depth * 0.3));
      ctx.globalAlpha = this.focus(i, 0.5);
      fillWedge(ctx, cx, cy, arc.inner, arc.outer, arc.a0, arc.a1, fill, this.css.gap);
      const mid = (arc.inner + arc.outer) / 2;
      const angle = (arc.a0 + arc.a1) / 2;
      const ring = arc.outer - arc.inner;
      const along = (arc.a1 - arc.a0) * mid;
      // Text is horizontal: beside the center it runs across the ring, above it along the arc.
      const room = Math.abs(Math.cos(angle)) > 0.7 ? ring - 6 : Math.min(along, ring * 2) - 6;
      if (room < 22 || along < 16) return;
      const font = this.textFont(600, 10);
      ctx.fillStyle = this.textOn(fill);
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const text = this.cut(arc.node.label, room, font);
      // Two letters and dots say nothing. The tooltip has the name.
      if (text !== arc.node.label && text.length < 5) return;
      ctx.fillText(text, cx + Math.cos(angle) * mid, cy + Math.sin(angle) * mid);
    });
    ctx.globalAlpha = 1;
  }
}
