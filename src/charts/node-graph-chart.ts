import {
  ChartBase,
  type ChartOptions,
  Engine,
  type Entrance,
  type TooltipRow,
  clamp,
  maxOf,
  measureText,
  NONE,
} from "../core.ts";

type Row = Record<string, any>;

interface Node {
  id: string;
  label: string;
  group: number;
  size: number;
  color?: string;
  links: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface Edge {
  from: Node;
  to: Node;
  value: number;
}

/**
 * Force-directed graph. A row with `source` and `target` is a link. A row with
 * an `id` describes a node (`label`, `group`, `size`, `color`) and is optional.
 * Nodes can be dragged.
 */
export class NodeGraphChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override morphs = false;
  protected override entrance: Entrance = "pop";
  nodes: Node[] = [];
  edges: Edge[] = [];
  private held: Node | null = null;
  private built = "";
  private groups: string[] = [];

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Node Graph", "nodegraph", { streamable: false, showStats: false, ...options });
    this.start();
    this.bindDrag();
  }

  override initData(): void {
    const links = [
      ["Gateway", "Auth"],
      ["Gateway", "Orders"],
      ["Gateway", "Catalog"],
      ["Orders", "Payments"],
      ["Orders", "Stock"],
      ["Catalog", "Search"],
      ["Catalog", "Stock"],
      ["Payments", "Ledger"],
      ["Auth", "Users"],
      ["Orders", "Mail"],
    ];
    this.data = [
      { id: "Gateway", group: "Edge", size: 3 },
      { id: "Auth", group: "Edge" },
      { id: "Payments", group: "Money", size: 2 },
      { id: "Ledger", group: "Money" },
      ...links.map(([source, target]) => ({ source, target })),
    ];
  }

  /** Rebuild nodes and links when the rows changed. Known nodes keep their position. */
  private build(): void {
    const key = `${this.dataGen}:${this.data.length}`;
    if (key === this.built) return;
    this.built = key;
    const before = new Map(this.nodes.map((node) => [node.id, node]));
    const nodes = new Map<string, Node>();
    const need = (value: unknown): Node => {
      const id = String(value);
      let node = nodes.get(id);
      if (!node) {
        const old = before.get(id);
        const turn = nodes.size * 2.39996;
        const reach = Math.sqrt(nodes.size + 0.5) * Math.min(this.w, this.h) * 0.09;
        node = {
          id,
          label: id,
          group: 0,
          size: 0,
          links: 0,
          x: old?.x ?? this.w / 2 + Math.cos(turn) * reach,
          y: old?.y ?? this.h / 2 + Math.sin(turn) * reach,
          vx: 0,
          vy: 0,
          r: 8,
        };
        nodes.set(id, node);
      }
      return node;
    };
    this.edges = [];
    for (const row of this.rows()) {
      if (row.source != null && row.target != null) {
        const edge = { from: need(row.source), to: need(row.target), value: Number(row.value ?? 1) || 0 };
        edge.from.links++;
        edge.to.links++;
        this.edges.push(edge);
      } else if (row.id != null) {
        const node = need(row.id);
        if (row.named) node.label = row.label;
        if (row.group != null) node.group = this.place("group", row.group, this.options.series);
        node.size = Math.max(0, Number(row.size) || 0);
        node.color = row.color;
      }
    }
    this.nodes = [...nodes.values()];
    this.groups = this.names("group");
    const most = maxOf(this.nodes.map((node) => node.size || node.links)) || 1;
    for (const node of this.nodes) node.r = 6 + 8 * Math.sqrt((node.size || node.links) / most);
    this.held = null;
    this.simActive = true;
  }

  override legendNames(): string[] {
    return this.groups;
  }

  /** Data changes rebuild the graph before the legend reads the groups. */
  protected override syncLegend(): void {
    this.build();
    super.syncLegend();
  }

  protected override seriesOf(index: number): number {
    return this.nodes[index]?.group ?? -1;
  }

  override hoverCount(): number {
    return this.nodes.length;
  }

  private bindDrag(): void {
    // The base class has read the pointer into `mx` and `my` before these run.
    this.listen(this.canvas, "pointerdown", () => {
      this.held =
        this.nodes.find((node) => Math.hypot(this.mx - node.x, this.my - node.y) < node.r + 4) ?? null;
      if (this.held) this.simActive = true;
    });
    const drop = () => {
      this.held = null;
    };
    this.listen(window, "pointerup", drop);
    this.listen(window, "pointercancel", drop);
    // A finger on a node moves the node. Anywhere else it scrolls the page.
    const keep = (event: Event) => {
      if (this.held) event.preventDefault();
    };
    this.listen(this.canvas, "touchstart", keep, { passive: false });
    this.listen(this.canvas, "pointermove", () => {
      if (!this.held) return;
      Object.assign(this.held, { x: this.mx, y: this.my, vx: 0, vy: 0 });
      this.simActive = true;
      this.update();
    });
  }

  override tooltipTitle(): string {
    return this.nodes[this.hoverIdx]?.label ?? "";
  }

  override tooltipRows(): TooltipRow[] {
    const node = this.nodes[this.hoverIdx];
    if (!node) return [];
    const color = this.tone({ idx: node.group, color: node.color }).a;
    return [{ label: `${node.links} ${node.links === 1 ? "link" : "links"}`, color }];
  }

  override updateHover(): void {
    this.hoverIdx = this.nodes.findIndex(
      (node) => Math.hypot(this.mx - node.x, this.my - node.y) < node.r + 3,
    );
  }

  override tick(): void {
    if (!this.simActive) return;
    // Reduced motion: settle out of sight and draw the result once.
    const rounds = Engine.reducedMotion ? 300 : 1;
    let moved = 0;
    for (let i = 0; i < rounds; i++) moved = this.step();
    this.dirty = true;
    if (moved < 0.05 || Engine.reducedMotion) this.simActive = false;
  }

  private step(): number {
    const { nodes, w, h } = this;
    const rest = Math.max(36, Math.min(90, Math.sqrt((w * h) / Math.max(1, nodes.length)) * 0.55));
    for (const a of nodes) {
      let fx = (w / 2 - a.x) * 0.005;
      let fy = (h / 2 - a.y) * 0.012;
      for (const b of nodes) {
        if (a === b) continue;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const square = dx * dx + dy * dy + 0.01;
        const push = ((rest * rest * 1.6) / (square * Math.sqrt(square))) * 6;
        fx += dx * push;
        fy += dy * push;
      }
      a.vx = (a.vx + clamp(fx, -60, 60) * 0.04) * 0.82;
      a.vy = (a.vy + clamp(fy, -60, 60) * 0.04) * 0.82;
    }
    for (const { from, to } of this.edges) {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const gap = Math.hypot(dx, dy) || 1;
      const pull = ((gap - rest) * 0.01) / gap;
      from.vx += dx * pull;
      from.vy += dy * pull;
      to.vx -= dx * pull;
      to.vy -= dy * pull;
    }
    let moved = 0;
    for (const node of nodes) {
      if (node === this.held) continue;
      node.x = clamp(node.x + node.vx, node.r + 4, w - node.r - 4);
      node.y = clamp(node.y + node.vy, node.r + 4, h - node.r - 20);
      moved = Math.max(moved, Math.abs(node.vx) + Math.abs(node.vy));
    }
    return moved;
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    this.build();
    const most = maxOf(this.edges.map((edge) => edge.value)) || 1;
    ctx.strokeStyle = this.theme.hairline;
    for (const { from, to, value } of this.edges) {
      const ends = [this.strength(from.group), this.strength(to.group)];
      ctx.globalAlpha =
        this.hides(from.group) || this.hides(to.group) ? Math.min(...ends) : Math.max(...ends);
      if (ctx.globalAlpha === 0) continue;
      ctx.lineWidth = this.css.ruleWidth * (1 + (most > 1 ? Math.max(0, value) / most : 0));
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const draw = (i: number) => {
      const node = this.nodes[i];
      const tone = this.tone({ idx: node.group, color: node.color });
      ctx.globalAlpha = this.focus(i, 0.55);
      this.dot(node.x, node.y, node.r, this.pale(tone.a, node.group));
      ctx.globalAlpha = 1;
      if (this.nodes.length > 40) return;
      ctx.font = this.font;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const text = this.cut(node.label, 90);
      const y = node.y + node.r + 5;
      const half = measureText(ctx, ctx.font, text) / 2;
      const x = clamp(node.x, half + 2, Math.max(half + 2, this.w - half - 2));
      // A rim in the card color lifts the name off the links behind it.
      ctx.lineWidth = this.css.haloWidth || NONE;
      ctx.strokeStyle = this.theme.marker;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = this.paleText(this.theme.muted, node.group);
      ctx.fillText(text, x, y);
    };
    this.inOrder(this.nodes.length, draw, (i) => this.nodes[i].group);
  }
}
