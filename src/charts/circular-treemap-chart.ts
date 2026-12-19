import {
  ChartBase,
  buildTree,
  rgba,
  sumOf,
  type ChartOptions,
  type TooltipRow,
  type TreeRow,
} from "../core.ts";

interface Circle {
  x: number;
  y: number;
  r: number;
  group: number;
  label: string;
  value: number;
  leaf: boolean;
  color?: string;
}

/** Groups as outlined circles, their children as filled ones. Area follows `value`. */
export class CircularTreemapChart extends ChartBase<TreeRow> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Circular Treemap", "circulartreemap", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = ["Europe", "Asia", "Americas", "Africa"].map((label) => ({
      label,
      children: Array.from({ length: 2 + Math.floor(Math.random() * 4) }, (_, i) => ({
        label: `${label} ${i + 1}`,
        value: Math.round(Math.random() * 30 + 8),
      })),
    }));
  }

  override hoverCount(): number {
    return this.circles().length;
  }

  private circles(): Circle[] {
    const groups = buildTree(this.data);
    const cols = Math.max(
      1,
      Math.min(groups.length, Math.round(Math.sqrt((groups.length * this.w) / this.h)) || 1),
    );
    const rows = Math.ceil(groups.length / cols);
    const cell = { w: this.w / cols, h: this.h / rows };
    const reach = Math.max(6, Math.min(cell.w, cell.h) / 2 - 5);
    const most = groups.reduce((m, group) => Math.max(m, group.value), 0) || 1;
    const out: Circle[] = [];
    groups.forEach((group, g) => {
      const x = cell.w * ((g % cols) + 0.5);
      const y = cell.h * (Math.floor(g / cols) + 0.5);
      const r = reach * Math.max(0.35, Math.sqrt(group.value / most));
      out.push({
        x,
        y,
        r,
        group: g,
        label: group.label,
        value: group.value,
        leaf: false,
        color: group.color,
      });
      const kids = group.children;
      const total = sumOf(kids.map((kid) => kid.value)) || 1;
      const ring = kids.length > 1 ? r * 0.54 : 0;
      const fit =
        kids.length > 1 ? Math.min(r - ring - 2, ring * Math.sin(Math.PI / kids.length) - 1) : r * 0.72;
      const top = kids.reduce((m, kid) => Math.max(m, kid.value), 0) / total || 1;
      kids.forEach((kid, k) => {
        const angle = -Math.PI / 2 + (k / kids.length) * Math.PI * 2;
        out.push({
          x: x + Math.cos(angle) * ring,
          y: y + Math.sin(angle) * ring,
          r: Math.max(1.5, fit * Math.sqrt(kid.value / total / top)),
          group: g,
          label: kid.label,
          value: kid.value,
          leaf: true,
          color: kid.color ?? group.color,
        });
      });
    });
    return out;
  }

  override tooltipTitle(): string {
    return this.circles()[this.hoverIdx]?.label ?? "";
  }

  override tooltipRows(): TooltipRow[] {
    const hit = this.circles()[this.hoverIdx];
    return hit
      ? [{ label: this.fmt(hit.value), color: this.tone({ idx: hit.group, color: hit.color }).a }]
      : [];
  }

  override updateHover(): void {
    this.hoverIdx = this.circles().findLastIndex((c) => Math.hypot(this.mx - c.x, this.my - c.y) < c.r);
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    this.circles().forEach((c, i) => {
      const color = this.tone({ idx: c.group, color: c.color }).a;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      if (c.leaf) {
        ctx.fillStyle = i === this.hoverIdx ? color : rgba(color, 0.7);
        ctx.fill();
      } else {
        ctx.strokeStyle = rgba(color, i === this.hoverIdx ? 1 : 0.5);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });
  }
}
