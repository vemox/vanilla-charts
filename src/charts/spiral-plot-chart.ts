import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  angleInSpan,
  clamp,
  fillWedge,
  hair,
  mixColor,
  snap,
} from "../core.ts";

type Row = Record<string, any>;

/** Full turns from the first row to the last. */
const TURNS = 3;

/** A long series wound up to show its cycle. Rows: `{ x, y }`. */
export class SpiralPlotChart extends ChartBase<Row> {
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spiral Plot", "spiral", { streamable: false, showStats: false, ...options });
    this.nameSeries([], [7]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    let v = 50;
    for (let i = 0; i < 52; i++) {
      v = clamp(v + (Math.random() - 0.5) * 20, 10, 100);
      this.data.push({ x: i + 1, y: v });
    }
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y), color: PALETTE[7].a }];
  }

  /** One bar per row on a spiral that starts at the top and winds outward. */
  private bars(): { a0: number; a1: number; base: number; reach: number; pitch: number }[] {
    const rows = this.rows();
    const radius = this.radius;
    const hole = radius * 0.16;
    const pitch = (radius - hole) / (TURNS + 1);
    const axis = this.yScale();
    const sweep = (TURNS * Math.PI * 2) / Math.max(1, rows.length);
    return rows.map((row, i) => ({
      a0: -Math.PI / 2 + i * sweep,
      a1: -Math.PI / 2 + (i + 1) * sweep,
      base: hole + ((i + 0.5) / rows.length) * TURNS * pitch,
      reach: Math.max(0, axis.inside(row.y) || 0) * pitch * 0.88,
      pitch,
    }));
  }

  private get radius(): number {
    return Math.max(12, Math.min(this.w, this.h) / 2 - 2);
  }

  override updateHover(): void {
    const dx = this.mx - this.w / 2;
    const dy = this.my - this.h / 2;
    const far = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    this.hoverIdx = this.bars().findIndex(
      (bar) => far >= bar.base - 1 && far <= bar.base + bar.pitch && angleInSpan(angle, bar.a0, bar.a1),
    );
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const cx = snap(this.w / 2);
    const cy = snap(this.h / 2);
    const rows = this.rows();
    const bars = this.bars();
    const axis = this.yScale();
    ctx.beginPath();
    for (const bar of bars) ctx.arc(cx, cy, bar.base - 0.5, bar.a0, bar.a1);
    ctx.strokeStyle = this.theme.gridStrong;
    ctx.lineWidth = hair(this.gridWidth);
    ctx.stroke();
    bars.forEach((bar, i) => {
      if (!(bar.reach > 0)) return;
      const color = this.tone({ idx: 7, color: rows[i].color }).a;
      ctx.globalAlpha = this.focus(i);
      const fill = mixColor(this.theme.marker, color, 0.45 + 0.55 * axis.inside(rows[i].y));
      fillWedge(ctx, cx, cy, bar.base, bar.base + bar.reach, bar.a0, bar.a1, fill, this.css.gap / 2);
    });
    ctx.globalAlpha = 1;
  }
}
