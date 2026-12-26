import { enclose, packCircles } from "../pack.ts";
import {
  ChartBase,
  type ChartOptions,
  type TooltipRow,
  type TreeRow,
  buildTree,
  measureText,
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
  protected override picks = "series" as const;
  protected override morphs = false;
  private kept: { key: string; circles: Circle[] } | null = null;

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

  private list(): { name: string; value: string; color: string }[] {
    return buildTree(this.data).map((group, idx) => ({
      name: group.label,
      value: this.short(group.value),
      color: this.tone({ idx, color: group.color }).a,
    }));
  }

  protected override pickNames(): string[] {
    return this.list().map((group) => group.name);
  }

  protected override seriesOf(index: number): number {
    return this.circles()[index]?.group ?? -1;
  }

  private circles(): Circle[] {
    const place = this.roundWithList(this.list(), 2);
    const key = `${this.dataGen}:${place.cx}:${place.cy}:${place.radius}`;
    if (this.kept?.key === key && this.data.length > 200) return this.kept.circles;
    const groups = buildTree(this.data).map((group) => {
      const kids = (group.children.length > 0 ? group.children : [group])
        .filter((kid) => kid.value > 0)
        .sort((a, b) => b.value - a.value)
        .map((kid) => ({ kid, x: 0, y: 0, r: Math.sqrt(kid.value) }));
      // A little air between children, relative to the group.
      const air = Math.sqrt(group.value) * 0.02;
      for (const kid of kids) kid.r += air;
      packCircles(kids);
      const hull = enclose(kids);
      return { group, kids, hull, air, x: 0, y: 0, r: hull.r * 1.05 + air };
    });
    const shown = groups.filter((item) => item.kids.length > 0).sort((a, b) => b.r - a.r);
    for (const item of shown) item.r *= 1.03;
    packCircles(shown);
    const all = enclose(shown);
    const scale = all.r > 0 ? place.radius / all.r : 0;
    const out: Circle[] = [];
    for (const item of shown) {
      const x = place.cx + (item.x - all.x) * scale;
      const y = place.cy + (item.y - all.y) * scale;
      const g = groups.indexOf(item);
      const { group, hull } = item;
      const same = { group: g, color: group.color };
      out.push({
        ...same,
        x,
        y,
        r: (item.r / 1.03) * scale,
        label: group.label,
        value: group.value,
        leaf: false,
      });
      for (const { kid, ...spot } of item.kids) {
        out.push({
          x: x + (spot.x - hull.x) * scale,
          y: y + (spot.y - hull.y) * scale,
          r: Math.max(0.5, (spot.r - item.air) * scale),
          group: g,
          label: kid.label,
          value: kid.value,
          leaf: true,
          color: kid.color ?? group.color,
        });
      }
    }
    this.kept = { key, circles: out };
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
    const circles = this.circles();
    if (circles.length === 0) return this.drawEmpty("No values above zero");
    const font = this.textFont(600, 11);
    circles.forEach((c, i) => {
      const share = this.strength(c.group);
      if (share === 0) return;
      const own = this.tone({ idx: c.group, color: c.color }).a;
      const color = this.pale(own, c.group);
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      if (!c.leaf) {
        ctx.fillStyle = this.wash(own, this.tint(i, 0.14, 0.28, 0.1) * share);
        ctx.fill();
        return;
      }
      ctx.globalAlpha = this.focus(i, 0.6);
      ctx.fillStyle = color;
      ctx.fill();
      const text = this.short(c.value);
      if (measureText(ctx, font, text) + 6 < c.r * 2) {
        ctx.fillStyle = this.paleText(this.textOn(own), c.group);
        ctx.font = font;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, c.x, c.y + 0.5);
      }
      ctx.globalAlpha = 1;
    });
    const { x, cy } = this.roundWithList(this.list(), 2);
    // A group is lit with any of its circles.
    const lit: number[] = [];
    circles.forEach((c, i) => (lit[c.group] = (lit[c.group] ?? 0) + this.lit(i)));
    this.sideList(x, cy, this.list(), (group) => lit[group] ?? 0);
  }
}
