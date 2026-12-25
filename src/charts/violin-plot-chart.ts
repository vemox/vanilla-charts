import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type Scale,
  type TooltipRow,
  densityOf,
  drawSmoothPath,
  finiteRange,
  fixedScale,
  niceScale,
  quartiles,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

export class ViolinPlotChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Violin Plot", "violin", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = ["North", "South", "East", "West"].map((label) => {
      const center = 30 + Math.random() * 40;
      return {
        label,
        values: Array.from({ length: 60 }, () =>
          Math.round(center + (Math.random() + Math.random() + Math.random() - 1.5) * 40),
        ),
      };
    });
  }

  private axis(): Scale {
    const domain = this.options.yDomain;
    if (domain) return fixedScale(domain[0], domain[1]);
    const { lo, hi } = finiteRange(super.rows().flatMap((row) => row.values ?? []));
    const room = (hi - lo) * 0.08;
    // Values that are never negative get an axis that is not either.
    return niceScale(lo >= 0 ? Math.max(0, lo - room) : lo - room, hi + room);
  }

  /** Raw `values` per row become a density over the shared value axis. */
  protected override rows(): Row[] {
    const rows = super.rows();
    return this.derived(rows, `${this.options.yDomain}`, () => {
      const axis = this.axis();
      return rows.map((row) => ({
        ...row,
        profile: densityOf(row.values ?? [], 64, axis.lo, axis.hi)?.curve ?? [],
      }));
    });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const five = quartiles(item.values ?? []);
    if (!five) return [];
    return [
      { label: `Median ${this.fmt(five.median)}`, color: this.tone(item).a },
      { label: `Middle half ${this.fmt(five.q1)} – ${this.fmt(five.q3)}` },
    ];
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    this.hoverIdx = slotAt(this.mx, left, this.w - left - right, this.data.length);
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    this.drawYAxis(PAD.left, PAD.top, w, h, this.axis());
    const slot = w / this.data.length;
    const maxWidth = slot * 0.38;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      if (d.profile.length < 2) continue;
      const col = this.tone(d);
      const cx = PAD.left + i * slot + slot / 2;
      const left = [],
        right = [];
      for (let k = 0; k < d.profile.length; k++) {
        if (d.profile[k] < 0.01) continue;
        const y = PAD.top + h - (k / (d.profile.length - 1)) * h;
        const ww = d.profile[k] * maxWidth;
        left.push({ x: cx - ww, y: y });
        right.push({ x: cx + ww, y: y });
      }
      ctx.beginPath();
      drawSmoothPath(ctx, left);
      for (let r = right.length - 1; r >= 0; r--) ctx.lineTo(right[r].x, right[r].y);
      ctx.closePath();
      ctx.fillStyle = this.wash(col.a, this.tint(i, 0.5, 0.8, 0.2));
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.stroke();
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(d.label, slot - 6), cx, PAD.top + h + 8);
    }
  }
}
