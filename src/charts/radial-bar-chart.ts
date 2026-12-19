import {
  ChartBase,
  clamp,
  strokeRing,
  ringStack,
  angleInSpan,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class RadialBarChart extends ChartBase<Row> {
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

  private ringGeom() {
    const data = this.rows();

    const G = this.besideLabels(
      data.map((d: Row) => `${d.label} — ${this.percent(d.value)}`),
      this.textFont(700, 11),
      this.w * 0.4,
      this.w * 0.74,
      Math.max(18, Math.min(this.w, this.h) / 2 - 16),
    );
    const outer = G.radius;
    let inner = Math.min(22, outer * 0.28);
    if (outer - inner < 12) inner = outer * 0.22;
    return { cx: G.cx, lx: G.x, cy: this.h / 2 + 4, rings: ringStack(inner, outer, this.data.length, 2.5) };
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
      strokeRing(ctx, geom.cx, geom.cy, ring.mid, frac, ring.width, col.a, this.track);
    }
    const lx = geom.lx,
      ly = geom.cy - (n * 20) / 2 + 8;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let j = 0; j < n; j++) {
      const col2 = this.tone(data[j]);
      ctx.fillStyle = col2.a;
      ctx.font = this.textFont(700, 11);
      ctx.fillText(
        this.cut(`${data[j].label} — ${this.percent(data[j].value)}`, this.w - lx - 4, ctx.font),
        lx,
        ly + j * 20,
      );
    }
  }
}
