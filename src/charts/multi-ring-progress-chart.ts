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

export class MultiRingProgressChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Multi-Ring Progress", "multiring", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = ["CPU", "Memory", "Disk"].map((label) => ({
      label,
      value: Math.round(Math.random() * 60 + 20),
    }));
  }

  override addData(): void {
    const data = this.data;

    for (let i = 0; i < this.data.length; i++)
      data[i].value = clamp(data[i].value + (Math.random() - 0.5) * 20, 5, 98);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `${this.fmt(item.value)} — ${this.percent(item.value)}`, color: this.tone(item).a }];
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
        break;
      }
    }
  }

  private ringGeom() {
    const outer = Math.max(16, Math.min(this.w, this.h) / 2 - 6);
    const inner = outer * 0.28;
    return { cx: this.w / 2, cy: this.h / 2, rings: ringStack(inner, outer, this.data.length, 3) };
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
    for (let i = 0; i < geom.rings.length; i++) {
      const d = data[i];
      const col = this.tone(d);
      const ring = geom.rings[i];
      const frac = clamp(d.value / this.full, 0, 1);
      strokeRing(ctx, geom.cx, geom.cy, ring.mid, frac, ring.width, col.a, this.track);
    }
  }
}
