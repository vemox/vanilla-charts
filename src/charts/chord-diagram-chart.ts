import { measureText, maxOf, ChartBase, PALETTE, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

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
    return [{ label: this.fmt(item.value), color: PALETTE[item.a % PALETTE.length].a }];
  }

  /** Radius that leaves room for the names on both sides. */
  private reach(): number {
    const widest = this.nodes.reduce((m, name) => Math.max(m, measureText(this.ctx, this.font, name)), 0);
    return Math.max(12, Math.min(this.h / 2 - 30, this.w / 2 - Math.min(widest, this.w * 0.2) - 24));
  }

  override updateHover(): void {
    const data = this.rows();

    const cx = this.w / 2,
      cy = this.h / 2 + 4,
      r = this.reach();
    const n = this.nodes.length;
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const a1 = -Math.PI / 2 + (d.a / n) * Math.PI * 2,
        a2 = -Math.PI / 2 + (d.b / n) * Math.PI * 2;
      const x1 = cx + Math.cos(a1) * r * 0.5,
        y1 = cy + Math.sin(a1) * r * 0.5;
      const x2 = cx + Math.cos(a2) * r * 0.5,
        y2 = cy + Math.sin(a2) * r * 0.5;
      const midx = (x1 + x2) / 2,
        midy = (y1 + y2) / 2;
      const dist = Math.hypot(this.mx - midx, this.my - midy);
      if (dist < 14 && dist < bestD) {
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
    const cx = this.w / 2,
      cy = this.h / 2 + 4,
      r = this.reach();
    const nodes = this.nodes;
    const n = nodes.length;
    const most = maxOf(data.map((d) => d.value)) || 1;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const a1 = -Math.PI / 2 + (d.a / n) * Math.PI * 2,
        a2 = -Math.PI / 2 + (d.b / n) * Math.PI * 2;
      const x1 = cx + Math.cos(a1) * r,
        y1 = cy + Math.sin(a1) * r;
      const x2 = cx + Math.cos(a2) * r,
        y2 = cy + Math.sin(a2) * r;
      const col = PALETTE[d.a % PALETTE.length];
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.strokeStyle = rgba(col.a, hov ? 0.9 : 0.4);
      ctx.lineWidth = Math.max(hov ? 2 : 1, (Math.max(0, d.value) / most) * (hov ? 6 : 4.5));
      ctx.stroke();
    }
    for (let j = 0; j < n; j++) {
      const ang = -Math.PI / 2 + (j / n) * Math.PI * 2;
      const x = cx + Math.cos(ang) * r,
        y = cy + Math.sin(ang) * r;
      const col2 = this.tone({ idx: j });
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = col2.a;
      ctx.fill();
      const lx = cx + Math.cos(ang) * (r + 16),
        ly = cy + Math.sin(ang) * (r + 16);
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      const side = Math.cos(ang);
      ctx.textAlign = side > 0.3 ? "left" : side < -0.3 ? "right" : "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(nodes[j], side > 0.3 ? this.w - lx - 4 : side < -0.3 ? lx - 4 : 120), lx, ly);
    }
  }
}
