import { ChartBase, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class SankeyChart extends ChartBase<Row> {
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
    const data = this.rows();

    const h = this.h - 40;
    const sources = this.sources,
      targets = this.targets;
    const x1 = this.gutter(70, sources),
      x2 = this.w - this.gutter(70, targets);
    const sTot = {} as Record<string, any>,
      tTot = {} as Record<string, any>;
    data.forEach((d: Row) => {
      sTot[d.s] = (sTot[d.s] || 0) + d.value;
      tTot[d.t] = (tTot[d.t] || 0) + d.value;
    });
    const total = data.reduce((a, b) => a + b.value, 0) || 1;
    const sY = {} as Record<string, any>,
      tY = {} as Record<string, any>;
    const gap = 6;
    const sAvail = Math.max(1, h - gap * Math.max(0, sources.length - 1));
    const tAvail = Math.max(1, h - gap * Math.max(0, targets.length - 1));
    let acc = 20;
    for (let i = 0; i < sources.length; i++) {
      const hgt = ((sTot[i] || 0) / total) * sAvail;
      sY[i] = { y0: acc, y1: acc + hgt };
      acc += hgt + gap;
    }
    acc = 20;
    for (let j = 0; j < targets.length; j++) {
      const hgt2 = ((tTot[j] || 0) / total) * tAvail;
      tY[j] = { y0: acc, y1: acc + hgt2 };
      acc += hgt2 + gap;
    }
    const sCursor = {} as Record<string, any>,
      tCursor = {} as Record<string, any>;
    const flows = [];
    for (let k = 0; k < this.data.length; k++) {
      const d = data[k];
      const fh = (d.value / total) * sAvail;
      const sy0 = sCursor[d.s] !== undefined ? sCursor[d.s] : sY[d.s].y0;
      const ty0 = tCursor[d.t] !== undefined ? tCursor[d.t] : tY[d.t].y0;
      const fh2 = (d.value / total) * tAvail;
      flows.push({
        s: d.s,
        t: d.t,
        value: d.value,
        idx: d.idx,
        color: d.color,
        sy0: sy0,
        sy1: sy0 + fh,
        ty0: ty0,
        ty1: ty0 + fh2,
      });
      sCursor[d.s] = sy0 + fh;
      tCursor[d.t] = ty0 + fh2;
    }
    return { x1: x1, x2: x2, sY: sY, tY: tY, flows: flows };
  }

  override updateHover(): void {
    const L = this.layout();
    this.hoverIdx = -1;
    for (let i = 0; i < L.flows.length; i++) {
      const f = L.flows[i];
      const t = (this.mx - L.x1) / (L.x2 - L.x1);
      if (t < 0 || t > 1) continue;
      const y0 = f.sy0 + (f.ty0 - f.sy0) * t,
        y1 = f.sy1 + (f.ty1 - f.sy1) * t;
      if (this.my >= y0 - 2 && this.my <= y1 + 2) {
        this.hoverIdx = i;
        break;
      }
    }
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const L = this.layout();
    const sources = this.sources,
      targets = this.targets;
    for (let i = 0; i < L.flows.length; i++) {
      const f = L.flows[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(f);
      ctx.beginPath();
      ctx.moveTo(L.x1, f.sy0);
      ctx.bezierCurveTo(L.x1 + (L.x2 - L.x1) / 2, f.sy0, L.x1 + (L.x2 - L.x1) / 2, f.ty0, L.x2, f.ty0);
      ctx.lineTo(L.x2, f.ty1);
      ctx.bezierCurveTo(L.x1 + (L.x2 - L.x1) / 2, f.ty1, L.x1 + (L.x2 - L.x1) / 2, f.sy1, L.x1, f.sy1);
      ctx.closePath();
      ctx.fillStyle = rgba(col.a, hov ? 0.75 : 0.4);
      ctx.fill();
    }
    ctx.font = this.textFont(600, 11);
    ctx.fillStyle = this.theme.fg;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let s = 0; s < sources.length; s++) {
      const r = L.sY[s];
      if (r) ctx.fillText(this.cut(sources[s], L.x1 - 12, ctx.font), L.x1 - 8, (r.y0 + r.y1) / 2);
    }
    ctx.textAlign = "left";
    for (let t = 0; t < targets.length; t++) {
      const r2 = L.tY[t];
      if (r2) ctx.fillText(this.cut(targets[t], this.w - L.x2 - 12, ctx.font), L.x2 + 8, (r2.y0 + r2.y1) / 2);
    }
  }
}
