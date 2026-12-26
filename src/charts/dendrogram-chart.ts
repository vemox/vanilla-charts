import {
  ChartBase,
  type ChartOptions,
  type TooltipRow,
  type TreeNode,
  type TreeRow,
  buildTree,
  crisp,
  hair,
} from "../core.ts";

/** `height` is where a cluster joins. Without it, each join sits one step above its children. */
export type DendrogramRow = TreeRow & { height?: number };

interface Joint {
  x: number;
  y: number;
  height: number;
  node: TreeNode;
  kids: Joint[];
}

/** The order in which clusters merge. Rows: `{ id, height, parent }` and `{ id, height }`. */
export class DendrogramChart extends ChartBase<DendrogramRow> {
  protected override morphs = false;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Dendrogram", "dendrogram", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    let open = Array.from({ length: 8 }, (_, i): DendrogramRow & { id: string } => ({ id: `S${i + 1}` }));
    this.data = [...open];
    for (let height = 1; open.length > 1; height++) {
      const i = Math.floor(Math.random() * (open.length - 1));
      const join = { id: `J${height}`, height };
      open[i].parent = join.id;
      open[i + 1].parent = join.id;
      this.data.push(join);
      open = [...open.slice(0, i), join, ...open.slice(i + 2)];
    }
  }

  override hoverCount(): number {
    return this.joints().leaves.length;
  }

  private joints(): { roots: Joint[]; leaves: Joint[]; top: number } {
    const leaves: Joint[] = [];
    let top = 0;
    const visit = (node: TreeNode): Joint => {
      const kids = node.children.map(visit);
      const below = kids.reduce((m, kid) => Math.max(m, kid.height), 0);
      const given = Number((node.source as DendrogramRow).height);
      const height = kids.length === 0 ? 0 : Number.isFinite(given) && given > 0 ? given : below + 1;
      const x = kids.length === 0 ? leaves.length : (kids[0].x + kids[kids.length - 1].x) / 2;
      const joint: Joint = { x, y: 0, height, node, kids };
      if (kids.length === 0) leaves.push(joint);
      top = Math.max(top, height);
      return joint;
    };
    const roots = buildTree(this.data).map(visit);
    const w = this.w - 60;
    const h = this.h - 40;
    const last = Math.max(1, leaves.length - 1);
    const settle = (joint: Joint) => {
      joint.x = leaves.length === 1 ? this.w / 2 : 30 + (joint.x / last) * w;
      joint.y = 10 + h - (joint.height / (top || 1)) * h;
      joint.kids.forEach(settle);
    };
    roots.forEach(settle);
    return { roots, leaves, top };
  }

  override tooltipTitle(): string {
    return this.joints().leaves[this.hoverIdx]?.node.label ?? "";
  }

  override tooltipRows(): TooltipRow[] {
    const { leaves, roots } = this.joints();
    const leaf = leaves[this.hoverIdx];
    let join = 0;
    const visit = (joint: Joint) => {
      if (joint.kids.includes(leaf)) join = joint.height;
      joint.kids.forEach(visit);
    };
    roots.forEach(visit);
    return leaf ? [{ label: `Joins at ${this.fmt(join)}`, color: this.tone({ idx: this.hoverIdx }).a }] : [];
  }

  override updateHover(): void {
    this.hoverIdx = this.joints().leaves.findIndex((p) => Math.hypot(this.mx - p.x, this.my - p.y) < 12);
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const { roots, leaves } = this.joints();
    ctx.strokeStyle = this.theme.hairline;
    ctx.lineWidth = hair(this.css.ruleWidth);
    ctx.lineJoin = "miter";
    ctx.beginPath();
    const visit = (joint: Joint) => {
      for (const kid of joint.kids) {
        ctx.moveTo(crisp(kid.x), kid.kids.length > 0 ? crisp(kid.y) : kid.y);
        ctx.lineTo(crisp(kid.x), crisp(joint.y));
        ctx.lineTo(crisp(joint.x), crisp(joint.y));
        visit(kid);
      }
    };
    roots.forEach(visit);
    ctx.stroke();
    const room = (this.w - 60) / Math.max(1, leaves.length - 1) - 4;
    leaves.forEach((leaf, i) => {
      ctx.globalAlpha = this.focus(i);
      this.dot(crisp(leaf.x), leaf.y, 4.5, this.tone({ idx: i, color: leaf.node.color }).a, 2);
      ctx.globalAlpha = 1;
      if (room < 14) return;
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.font;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(leaf.node.label, room), leaf.x, leaf.y + 8);
    });
  }
}
