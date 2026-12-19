import {
  finiteRange,
  niceScale,
  type Scale,
  densityOf,
  fixedScale,
  quartiles,
  ChartBase,
  rgba,
  drawSmoothPath,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class ViolinPlotChart extends ChartBase<Row> {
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
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (data.length === 0) return;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (!(w > 0) || !(h > 0)) return;
    const slot = w / data.length;
    const maxWidth = slot * 0.38;
    for (let i = 0; i < data.length; i++) {
      const cx = PAD.left + i * slot + slot / 2;
      const profile = data[i].profile || [];
      if (profile.length < 2) continue;
      const k = ((PAD.top + h - this.my) / h) * (profile.length - 1);
      if (k < 0 || k > profile.length - 1) continue;
      const k0 = Math.floor(k),
        k1 = Math.min(profile.length - 1, k0 + 1);
      let ww = profile[k0] + (profile[k1] - profile[k0]) * (k - k0);
      ww = ww * maxWidth;
      if (Math.abs(this.mx - cx) <= ww + 3) {
        this.hoverIdx = i;
        return;
      }
    }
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
      const hov = i === this.hoverIdx;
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
      const grad = ctx.createLinearGradient(cx - maxWidth, 0, cx + maxWidth, 0);
      grad.addColorStop(0, col.b);
      grad.addColorStop(1, col.a);
      ctx.beginPath();
      drawSmoothPath(ctx, left);
      for (let r = right.length - 1; r >= 0; r--) ctx.lineTo(right[r].x, right[r].y);
      ctx.closePath();
      ctx.fillStyle = hov ? grad : rgba(col.a, 0.55);
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(d.label, slot - 6), cx, PAD.top + h + 8);
    }
  }
}
