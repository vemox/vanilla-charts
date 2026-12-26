import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  angleInSpan,
  clamp,
  ringStack,
  strokeRing,
} from "../core.ts";

type Row = Record<string, any>;

/** Progress per category in concentric arcs. Rows: `{ label, value }`. */
export class RadialBarChart extends ChartBase<Row> {
  protected override picks = "rows" as const;
  protected override entrance: Entrance = "sweep";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Radial Bar Chart", "radialbar", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 5; i++)
      this.data.push({ label: "Team " + (i + 1), value: Math.round(Math.random() * 80 + 15) });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `${this.fmt(item.value)} of ${this.fmt(this.full)}`, color: this.tone(item).a }];
  }

  override updateHover(): void {
    const geom = this.ringGeom();
    const dx = this.mx - geom.cx,
      dy = this.my - geom.cy;
    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const rows = this.rows();
    this.hoverIdx = -1;
    for (let i = 0; i < geom.rings.length; i++) {
      const ring = geom.rings[i];
      if (dist < ring.inner - 0.75 || dist > ring.outer + 0.75) continue;
      const frac = clamp((rows[i] ? rows[i].value : 0) / this.full, 0, 1);
      const start = -Math.PI / 2;
      if (frac >= 0.999 || angleInSpan(ang, start, start + frac * Math.PI * 2)) {
        this.hoverIdx = i;
        return;
      }
    }
  }

  private list(): { name: string; value: string; color: string }[] {
    return this.rows().map((d: Row) => ({
      name: d.label,
      value: this.percent(d.value),
      color: this.tone(d).a,
    }));
  }

  private ringGeom() {
    const G = this.roundWithList(this.list());
    const inner = G.radius * 0.3;
    return {
      cx: G.cx,
      lx: G.x,
      cy: G.cy,
      rings: ringStack(inner, G.radius, Math.min(this.data.length, Math.ceil(G.radius / 3)), 4),
    };
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const geom = this.ringGeom();
    const n = geom.rings.length;
    if (!n) {
      this.drawEmpty();
      return;
    }
    for (let i = 0; i < n; i++) {
      const d = data[i];
      const col = this.tone(d);
      const ring = geom.rings[i];
      const frac = clamp(d.value / this.full, 0, 1);
      if (this.focus(i) === 0) continue;
      ctx.globalAlpha = this.focus(i);
      strokeRing(ctx, geom.cx, geom.cy, ring.mid, frac, ring.width, col.a, this.track);
    }
    ctx.globalAlpha = 1;
    this.sideList(geom.lx, geom.cy, this.list());
  }
}
