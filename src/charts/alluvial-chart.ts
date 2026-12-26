import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  clamp,
  fillBox,
  maxOf,
  safeDiv,
  NONE,
} from "../core.ts";

type Row = Record<string, any>;

/** Highest `stage`. One wrong number must not build a billion columns. */
const LAST = 63;

/** Flow through several stages. Rows: `{ stage, source, target, value }`. */
export class AlluvialChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Alluvial Diagram", "alluvial", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const stages = [
      ["Search", "Social"],
      ["Trial", "Demo", "Free"],
      ["Paid", "Churned"],
    ];
    this.data = [];
    for (let stage = 0; stage < 2; stage++)
      for (const source of stages[stage])
        for (const target of stages[stage + 1])
          this.data.push({ stage, source, target, value: Math.round(Math.random() * 30 + 10) });
  }

  override shape(row: Row, index: number): Row {
    const from = clamp(Math.floor(Number(row.stage)), 0, LAST);
    const a = this.place(`stage ${from}`, row.source);
    const b = this.place(`stage ${from + 1}`, row.target);
    return { ...super.shape(row, index), from, a, b, idx: a, value: Math.max(0, Number(row.value) || 0) };
  }

  /** Node names per stage, in order of appearance. */
  get stages(): string[][] {
    const last = maxOf(this.rows().map((row) => row.from + 1));
    return Array.from({ length: last + 1 }, (_, i) => this.names(`stage ${i}`));
  }

  override tooltipTitle(item: Row): string {
    return `${item.source} → ${item.target}`;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  private nodeLayout() {
    const data = this.rows();

    const w = this.w,
      h = this.h - 28;
    const stages = this.stages;
    const cols = stages.length;
    const xs = [];
    const left = this.gutter(40, stages[0]) - 8;
    const right = this.gutter(40, stages[cols - 1]) - 8;
    for (let c = 0; c < cols; c++) xs.push(left + (c / (cols - 1)) * (w - left - right));
    const totals = stages.map((stage) => stage.map(() => 0));
    for (let e = 0; e < this.data.length; e++) {
      const d = data[e];
      totals[d.from][d.a] += d.value;
      totals[d.from + 1][d.b] += d.value;
    }
    const pos = [];
    for (let c2 = 0; c2 < cols; c2++) {
      const n = stages[c2].length;
      const colTotal = totals[c2].reduce((a: any, b: any) => a + b, 0) || 1;
      const col = [];
      let acc = 18;
      const gap = 6;
      const avail = h - gap * (n - 1);
      for (let i = 0; i < n; i++) {
        const nodeH = Math.max((totals[c2][i] / colTotal) * avail, 6);
        col.push({ x: xs[c2], y0: acc, y1: acc + nodeH });
        acc += nodeH + gap;
      }
      pos.push(col);
    }
    return pos;
  }

  private computeFlows() {
    const data = this.rows();

    const pos = this.nodeLayout();
    const totals = this.stages.map((stage: any) => stage.map(() => 0));
    for (let e = 0; e < this.data.length; e++) {
      var d = data[e];
      totals[d.from][d.a] += d.value;
      totals[d.from + 1][d.b] += d.value;
    }
    const sCursor = {} as Record<string, any>,
      tCursor = {} as Record<string, any>;
    const flows = [];
    for (let i = 0; i < this.data.length; i++) {
      var d = data[i];
      const n0 = pos[d.from][d.a],
        n1 = pos[d.from + 1][d.b];
      const h0 = (n0.y1 - n0.y0) * safeDiv(d.value, totals[d.from][d.a]);
      const h1 = (n1.y1 - n1.y0) * safeDiv(d.value, totals[d.from + 1][d.b]);
      const key0 = d.from + "_" + d.a,
        key1 = d.from + 1 + "_" + d.b;
      const y0start = sCursor[key0] !== undefined ? sCursor[key0] : n0.y0;
      const y1start = tCursor[key1] !== undefined ? tCursor[key1] : n1.y0;
      flows.push({ x0: n0.x, x1: n1.x, sy0: y0start, sy1: y0start + h0, ty0: y1start, ty1: y1start + h1 });
      sCursor[key0] = y0start + h0;
      tCursor[key1] = y1start + h1;
    }
    return { pos: pos, flows: flows };
  }

  override updateHover(): void {
    const F = this.computeFlows();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < F.flows.length; i++) {
      const f = F.flows[i];
      const midx = (f.x0 + f.x1) / 2,
        midy = ((f.sy0 + f.sy1) / 2 + (f.ty0 + f.ty1) / 2) / 2;
      const dist = Math.hypot(this.mx - midx, this.my - midy);
      if (dist < 24 && dist < bestD) {
        bestD = dist;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const F = this.computeFlows();
    const pos = F.pos;
    const stages = this.stages;
    for (let i = 0; i < F.flows.length; i++) {
      const f = F.flows[i];
      const d = data[i];
      const col = this.tone(d);
      const midx = (f.x0 + f.x1) / 2;
      ctx.beginPath();
      ctx.moveTo(f.x0, f.sy0);
      ctx.bezierCurveTo(midx, f.sy0, midx, f.ty0, f.x1, f.ty0);
      ctx.lineTo(f.x1, f.ty1);
      ctx.bezierCurveTo(midx, f.ty1, midx, f.sy1, f.x0, f.sy1);
      ctx.closePath();
      ctx.fillStyle = this.wash(col.a, this.tint(i, 0.5, 0.85, 0.2));
      ctx.fill();
    }
    // A stage without rows has no nodes.
    const xAfter = (c: number) => pos[c + 1][0]?.x ?? this.w;
    for (let c = 0; c < pos.length; c++) {
      for (let i2 = 0; i2 < pos[c].length; i2++) {
        const nd = pos[c][i2];
        ctx.fillStyle = this.theme.muted;
        fillBox(ctx, nd.x - 3, nd.y0, 6, nd.y1 - nd.y0);
        ctx.fillStyle = c > 0 && c < pos.length - 1 ? this.theme.fg : this.theme.muted;
        ctx.font = FONT;
        ctx.textAlign = c === 0 ? "right" : "left";
        ctx.textBaseline = "middle";
        const lx = c === 0 ? nd.x - 8 : nd.x + 8;
        const ly = c > 0 && c < pos.length - 1 ? nd.y0 + 9 : (nd.y0 + nd.y1) / 2;
        const room = c === 0 ? lx - 4 : c === pos.length - 1 ? this.w - lx - 4 : xAfter(c) - lx - 8;
        const text = this.cut(stages[c][i2], room);
        ctx.lineWidth = this.css.haloWidth || NONE;
        ctx.strokeStyle = this.theme.marker;
        ctx.strokeText(text, lx, ly);
        ctx.fillText(text, lx, ly);
      }
    }
  }
}
