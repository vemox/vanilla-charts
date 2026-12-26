import { ChartBase, type ChartOptions, type Entrance, type TooltipRow, fillBox } from "../core.ts";

type Row = Record<string, any>;

/** Width of a node. */
const BAR = 6;

/** Flow between sources and targets, by width. Rows: `{ source, target, value }`. */
export class SankeyChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Sankey Diagram", "sankey", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (const source of ["Search", "Social", "Direct", "Referral"])
      for (const target of ["Signup", "Bounce", "Newsletter"])
        if (Math.random() > 0.25)
          this.data.push({ source, target, value: Math.round(Math.random() * 40 + 8) });
  }

  override shape(row: Row, index: number): Row {
    const s = this.place("source", row.source, this.options.categories);
    const t = this.place("target", row.target, this.options.columns);
    return { ...super.shape(row, index), s, t, idx: s, value: Math.max(0, Number(row.value) || 0) };
  }

  get sources(): string[] {
    return this.names("source");
  }

  get targets(): string[] {
    return this.names("target");
  }

  override tooltipTitle(item: Row): string {
    return `${item.source} → ${item.target}`;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  private layout() {
    const rows = this.rows();
    const { sources, targets } = this;
    const x1 = this.gutter(24, sources) + BAR;
    const x2 = this.w - this.gutter(24, targets) - BAR;
    const out = sources.map(() => 0);
    const into = targets.map(() => 0);
    let total = 0;
    for (const d of rows) {
      out[d.s] += d.value;
      into[d.t] += d.value;
      total += d.value;
    }
    const gap = Math.min(12, this.h / (4 * Math.max(sources.length, targets.length, 1)));
    // One scale for both sides, so a ribbon is equally thick from end to end.
    const tall = this.h - 12 - gap * (Math.max(sources.length, targets.length) - 1);
    const unit = Math.max(0, tall) / (total || 1);
    const column = (sums: number[]) => {
      let y = (this.h - total * unit - gap * (sums.length - 1)) / 2;
      return sums.map((sum) => {
        const node = { y0: y, y1: y + sum * unit, at: y };
        y = node.y1 + gap;
        return node;
      });
    };
    const left = column(out);
    const right = column(into);
    const flows = rows.map((d) => ({ row: d, sy: 0, ty: 0, size: d.value * unit }));
    // Leave and arrive in the order of the other side. Ribbons of one node then never cross.
    for (const flow of [...flows].sort((a, b) => a.row.t - b.row.t)) {
      flow.sy = left[flow.row.s].at;
      left[flow.row.s].at += flow.size;
    }
    for (const flow of [...flows].sort((a, b) => a.row.s - b.row.s)) {
      flow.ty = right[flow.row.t].at;
      right[flow.row.t].at += flow.size;
    }
    return { x1, x2, left, right, flows, out, into };
  }

  override updateHover(): void {
    const { x1, x2, flows } = this.layout();
    const share = (this.mx - x1) / (x2 - x1);
    this.hoverIdx = -1;
    if (!(share >= 0) || share > 1) return;
    const lift = rise(share);
    this.hoverIdx = flows.findIndex((flow) => {
      const y = flow.sy + (flow.ty - flow.sy) * lift;
      return this.my >= y - 1 && this.my <= y + flow.size + 1;
    });
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const { x1, x2, left, right, flows, out, into } = this.layout();
    const { sources, targets } = this;
    const mid = (x1 + x2) / 2;
    flows.forEach((flow, i) => {
      if (!(flow.size > 0)) return;
      ctx.beginPath();
      ctx.moveTo(x1, flow.sy);
      ctx.bezierCurveTo(mid, flow.sy, mid, flow.ty, x2, flow.ty);
      ctx.lineTo(x2, flow.ty + flow.size);
      ctx.bezierCurveTo(mid, flow.ty + flow.size, mid, flow.sy + flow.size, x1, flow.sy + flow.size);
      ctx.closePath();
      ctx.fillStyle = this.wash(this.tone(flow.row).a, this.tint(i, 0.38, 0.7, 0.12));
      ctx.fill();
    });
    const names = (list: string[], nodes: { y0: number; y1: number }[], sums: number[], onLeft: boolean) => {
      list.forEach((name, i) => {
        const { y0, y1 } = nodes[i];
        if (!(y1 > y0)) return;
        ctx.fillStyle = onLeft ? this.tone({ idx: i }).a : this.theme.muted;
        fillBox(ctx, onLeft ? x1 - BAR : x2, y0, BAR, y1 - y0);
        const x = onLeft ? x1 - BAR - 8 : x2 + BAR + 8;
        const y = (y0 + y1) / 2;
        const room = onLeft ? x - 4 : this.w - x - 4;
        const both = y1 - y0 >= 28;
        ctx.textAlign = onLeft ? "right" : "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = this.theme.fg;
        ctx.font = this.font;
        ctx.fillText(this.cut(name, room), x, both ? y - 6.5 : y);
        if (!both) return;
        ctx.fillStyle = this.theme.muted;
        ctx.fillText(this.short(sums[i]), x, y + 7.5);
      });
    };
    names(sources, left, out, true);
    names(targets, right, into, false);
  }
}

/** Height of a ribbon's curve at `x`, both 0–1. */
function rise(x: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 16; i++) {
    const t = (lo + hi) / 2;
    if (1.5 * t * (1 - t) + t ** 3 < x) lo = t;
    else hi = t;
  }
  return lo * lo * (3 - 2 * lo);
}
