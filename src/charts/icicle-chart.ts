/* Icicle / partition: rectangle hierarchy. Area encodes non-negative weight. */
import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  cellBox,
  mixColor,
  roundRect,
} from "../core.ts";

type Row = { id?: string; parent?: string; label?: string; value?: number };

interface NodeBox {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  value: number;
  depth: number;
  /** Color slot: the child of the root this box belongs to. */
  branch: number;
}

/** A hierarchy as stacked rows, parent above child. Rows: `{ id, parent, label, value }`. */
export class IcicleChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
  private _key = "";
  private _boxes: NodeBox[] = [];

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Icicle Chart", "icicle", { streamable: false, showStats: false, ...options });
    if (options?.padding?.left == null) this.pad.left = 16;
    if (options?.padding?.bottom == null) this.pad.bottom = 16;
    this.start();
  }

  override initData(): void {
    this.data = [
      { id: "all", parent: "", label: "All", value: 0 },
      { id: "a", parent: "all", label: "Alpha", value: 0 },
      { id: "b", parent: "all", label: "Beta", value: 0 },
      { id: "c", parent: "all", label: "Gamma", value: 16 },
      { id: "a1", parent: "a", label: "A1", value: 22 },
      { id: "a2", parent: "a", label: "A2", value: 18 },
      { id: "b1", parent: "b", label: "B1", value: 14 },
      { id: "b2", parent: "b", label: "B2", value: 10 },
    ];
  }

  override tooltipTitle(item: Row): string {
    return String(item.label || item.id || "Node");
  }

  override tooltipRows(item: Row): TooltipRow[] {
    let value = Number(item.value) || 0;
    let depth = 0;
    for (let i = 0; i < this._boxes.length; i++) {
      if (this._boxes[i].index === this.hoverIdx) {
        value = this._boxes[i].value;
        depth = this._boxes[i].depth;
        break;
      }
    }
    return [{ label: this.fmt(value) + " weight", color: PALETTE[depth % PALETTE.length].a }];
  }

  private boxes(): NodeBox[] {
    const PAD = this.pad;
    const w = Math.max(0, this.w - PAD.left - PAD.right);
    const h = Math.max(0, this.h - PAD.top - PAD.bottom);
    const key = this.dataGen + ":" + this.data.length + ":" + Math.round(w) + "x" + Math.round(h);
    if (key === this._key) return this._boxes;
    const rows = this.data as Row[];
    const byId = new Map<string, number>();
    const kids = new Map<string, number[]>();
    for (let i = 0; i < rows.length; i++) {
      const id = String(rows[i].id ?? i);
      byId.set(id, i);
      kids.set(id, []);
    }
    const roots: number[] = [];
    for (let j = 0; j < rows.length; j++) {
      const parent = rows[j].parent ? String(rows[j].parent) : "";
      if (parent && byId.has(parent) && parent !== String(rows[j].id ?? j)) {
        kids.get(parent)!.push(j);
      } else roots.push(j);
    }
    const weightMemo = new Map<number, number>();
    const visiting = new Set<number>();
    const weight = (index: number): number => {
      const cached = weightMemo.get(index);
      if (cached != null) return cached;
      if (visiting.has(index)) return 0;
      visiting.add(index);
      const id = String(rows[index].id ?? index);
      const children = kids.get(id) || [];
      let total = 0;
      if (children.length === 0) {
        const raw = Number(rows[index].value);
        total = Number.isFinite(raw) && raw > 0 ? raw : 0;
      } else {
        for (let c = 0; c < children.length; c++) total += weight(children[c]);
      }
      visiting.delete(index);
      weightMemo.set(index, total);
      return total;
    };
    let depthOf = 0;
    // Rows that share an id share their children, which can loop.
    const walked = new Set<number>();
    const placed = new Set<number>();
    const walkDepth = (index: number, depth: number) => {
      if (walked.has(index)) return;
      walked.add(index);
      if (depth > depthOf) depthOf = depth;
      const id = String(rows[index].id ?? index);
      const children = kids.get(id) || [];
      for (let c = 0; c < children.length; c++) walkDepth(children[c], depth + 1);
    };
    for (let r = 0; r < roots.length; r++) walkDepth(roots[r], 0);
    const bands = depthOf + 1;
    const rowH = bands > 0 ? h / bands : h;
    const boxes: NodeBox[] = [];
    const place = (index: number, x: number, y: number, width: number, depth: number, branch: number) => {
      const value = weight(index);
      if (!(width > 0.5) || !(value > 0) || placed.has(index)) return;
      placed.add(index);
      boxes.push({
        index,
        x,
        y,
        w: width,
        h: rowH,
        label: String(rows[index].label || rows[index].id || ""),
        value,
        depth,
        branch,
      });
      const id = String(rows[index].id ?? index);
      const children = kids.get(id) || [];
      let cursor = x;
      for (let c = 0; c < children.length; c++) {
        const child = children[c];
        const share = value > 0 ? width * (weight(child) / value) : 0;
        place(child, cursor, y + rowH, share, depth + 1, depth === 0 && roots.length === 1 ? c + 1 : branch);
        cursor += share;
      }
    };
    let rootWeight = 0;
    for (let a = 0; a < roots.length; a++) rootWeight += weight(roots[a]);
    let cursor = PAD.left;
    for (let b = 0; b < roots.length; b++) {
      const share = rootWeight > 0 ? w * (weight(roots[b]) / rootWeight) : 0;
      place(roots[b], cursor, PAD.top, share, 0, b);
      cursor += share;
    }
    this._boxes = boxes;
    this._key = key;
    return boxes;
  }

  override updateHover(): void {
    this.hit = null;
    const boxes = this.boxes();
    this.hoverIdx = -1;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const box = boxes[i];
      if (this.mx >= box.x && this.mx <= box.x + box.w && this.my >= box.y && this.my <= box.y + box.h) {
        this.hoverIdx = box.index;
        this.hit = {
          datum: this.data[box.index],
          sourceIndex: box.index,
          markType: "icicle",
          distancePx: 0,
          anchorX: box.x + box.w / 2,
          anchorY: box.y + box.h / 2,
        };
        return;
      }
    }
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const boxes = this.boxes();
    if (boxes.length === 0) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Nothing to partition");
      return;
    }
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      const col = this.tone({ idx: box.branch });
      ctx.fillStyle = mixColor(this.theme.marker, col.a, this.focus(box.index, 0.45));
      const cell = cellBox(box.x, box.y, box.w, box.h);
      roundRect(ctx, cell.x, cell.y, cell.w, cell.h, cell.r);
      ctx.fill();
      if (box.w > 26 && box.h > 16) {
        ctx.fillStyle = this.textOn(col.a);
        ctx.font = this.font;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        this.cellText(box.x + box.w / 2, () =>
          ctx.fillText(this.cut(box.label, box.w - 14), box.x + 8, box.y + box.h / 2),
        );
      }
    }
  }
}
