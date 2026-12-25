import {
  ChartBase,
  type ChartOptions,
  type TooltipRow,
  type TreeNode,
  type TreeRow,
  buildTree,
  crisp,
  hair,
  mixColor,
  roundRect,
  walkTree,
} from "../core.ts";

interface Box {
  node: TreeNode;
  x: number;
  y: number;
  w: number;
  parent: Box | null;
  /** Color slot: the branch below the root. */
  branch: number;
}

const BOX_H = 28;

/** Top-down tree of any depth. Leaves share the width, parents sit above their children. */
export class TreeDiagramChart extends ChartBase<TreeRow> {
  protected override morphs = false;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Tree Diagram", "treediagram", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const teams: Record<string, string[]> = {
      Product: ["Design", "UX"],
      Platform: ["Web", "Data"],
      Sales: ["EU", "US"],
    };
    this.data = [{ id: "CEO" }];
    for (const [id, people] of Object.entries(teams)) {
      this.data.push({ id, parent: "CEO" }, ...people.map((name) => ({ id: name, parent: id })));
    }
  }

  private boxes(): Box[] {
    const roots = buildTree(this.data);
    const nodes = walkTree(roots);
    const leaves = nodes.filter((node) => node.children.length === 0);
    const depth = nodes.reduce((m, node) => Math.max(m, node.depth), 0);
    const slot = (this.w - 16) / Math.max(1, leaves.length);
    const rowH = depth > 0 ? (this.h - BOX_H - 24) / depth : 0;
    const xs = new Map(leaves.map((node, i) => [node, 8 + (i + 0.5) * slot]));
    const at = (node: TreeNode): number => {
      let x = xs.get(node);
      if (x == null) {
        x = (at(node.children[0]) + at(node.children[node.children.length - 1])) / 2;
        xs.set(node, x);
      }
      return x;
    };
    const out: Box[] = [];
    const visit = (node: TreeNode, parent: Box | null, branch: number) => {
      const room = node.children.length > 0 ? Math.max(slot, slot * node.children.length * 0.8) : slot;
      const y = depth > 0 ? 12 + BOX_H / 2 + node.depth * rowH : this.h / 2;
      const box: Box = { node, x: at(node), y, w: Math.max(10, Math.min(92, room - 6)), parent, branch };
      out.push(box);
      node.children.forEach((child, i) =>
        visit(child, box, node.depth === 0 && roots.length === 1 ? i + 1 : branch),
      );
    };
    roots.forEach((root, i) => visit(root, null, i));
    return out;
  }

  override hoverCount(): number {
    return this.boxes().length;
  }

  override tooltipTitle(): string {
    return this.boxes()[this.hoverIdx]?.node.label ?? "";
  }

  override tooltipRows(): TooltipRow[] {
    const box = this.boxes()[this.hoverIdx];
    if (!box) return [];
    const color = this.tone({ idx: box.branch, color: box.node.color }).a;
    const kids = box.node.children.length;
    if (kids > 0) return [{ label: `${kids} ${kids === 1 ? "child" : "children"}`, color }];
    return [{ label: box.parent ? `Under ${box.parent.node.label}` : "Root", color }];
  }

  override updateHover(): void {
    this.hoverIdx = this.boxes().findIndex(
      (box) => Math.abs(this.mx - box.x) <= box.w / 2 && Math.abs(this.my - box.y) <= BOX_H / 2,
    );
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const boxes = this.boxes();
    // One path, so crossings of the translucent line do not turn darker.
    ctx.strokeStyle = this.theme.hairline;
    ctx.lineWidth = hair(this.css.ruleWidth);
    ctx.lineJoin = "miter";
    ctx.beginPath();
    for (const { parent, x, y } of boxes) {
      if (!parent) continue;
      const mid = crisp((parent.y + y) / 2);
      ctx.moveTo(crisp(parent.x), parent.y);
      ctx.lineTo(crisp(parent.x), mid);
      ctx.lineTo(crisp(x), mid);
      ctx.lineTo(crisp(x), y);
    }
    ctx.stroke();
    const font = this.textFont(600, 11);
    const narrow = this.textFont(600, 9.5);
    boxes.forEach((box, i) => {
      const color = this.tone({ idx: box.branch, color: box.node.color }).a;
      const left = box.x - box.w / 2;
      const top = box.y - BOX_H / 2;
      roundRect(ctx, left, top, box.w, BOX_H, 6);
      ctx.fillStyle = mixColor(this.theme.marker, color, this.focus(i, 0.45));
      ctx.fill();
      if (box.w < 22) return;
      ctx.fillStyle = this.textOn(color);
      const small = box.w < 60;
      const face = small ? narrow : font;
      ctx.font = face;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(box.node.label, box.w - (small ? 4 : 10), face), box.x, box.y);
    });
  }
}
