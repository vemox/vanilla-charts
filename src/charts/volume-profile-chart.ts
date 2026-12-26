import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  type VolumeProfile,
  type VolumeRow,
  decimateMinMax,
  fillBox,
  fmtStep,
  priceOf,
  volumeProfile,
} from "../core.ts";

/** Options of `VolumeProfileChart`. */
export interface VolumeProfileOptions extends ChartOptions {
  /** Price levels. Default 24. */
  bins?: number;
  /** Share of the volume inside the value area, 0–1. Default 0.7. */
  valueArea?: number;
}

interface Layout {
  priceW: number;
  barX: number;
  barW: number;
  rowH: number;
  lo: number;
  hi: number;
  max: number;
  /** Top edge of bin `i`. Bin 0 is the lowest price. */
  y: (bin: number) => number;
  yFor: (price: number) => number;
}

/** Closing price on the left, volume per price level on the right, one y axis. */
export class VolumeProfileChart extends ChartBase<VolumeRow> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "reveal";
  bins: number;
  valueArea: number;
  private painted: { gen: number; value: VolumeProfile | null } | null = null;

  constructor(container: HTMLElement, options?: VolumeProfileOptions) {
    super(container, "Volume Profile", "volumeprofile", { streamable: false, showStats: false, ...options });
    const bins = options?.bins;
    const share = options?.valueArea;
    this.bins = bins != null && bins >= 1 ? Math.min(400, Math.floor(bins)) : 24;
    this.valueArea = share != null && share > 0 && share <= 1 ? share : 0.7;
    this.fixLegend([
      { label: "Up volume", color: "var(--cc-good)" },
      { label: "Down volume", color: "var(--cc-bad)" },
      { label: "Point of control", color: "var(--cc-series-5)" },
    ]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    let o = 100;
    for (let i = 0; i < 90; i++) {
      const c = 104 + Math.sin(i / 9) * 8 + Math.sin(i / 3.1) * 2.5;
      const h = Math.max(o, c) + 0.8 + (i % 4) * 0.4;
      const l = Math.min(o, c) - 0.8 - (i % 3) * 0.5;
      this.data.push({ o, h, l, c, volume: 40 + Math.abs(Math.cos(i / 9)) * 25 + (i % 7) * 6 });
      o = c;
    }
  }

  override hoverCount(): number {
    return this.profile()?.bins.length ?? 0;
  }

  override tooltipTitle(): string {
    const bin = this.profile()?.bins[this.hoverIdx];
    return bin
      ? `${fmtStep(bin.low, (bin.high - bin.low) / 10)} – ${fmtStep(bin.high, (bin.high - bin.low) / 10)}`
      : "Volume profile";
  }

  override tooltipRows(): TooltipRow[] {
    const profile = this.profile();
    const bin = profile?.bins[this.hoverIdx];
    if (!profile || !bin) return [];
    const rows: TooltipRow[] = [
      { label: `Up ${this.short(bin.up)}`, color: this.theme.good },
      { label: `Down ${this.short(bin.down)}`, color: this.theme.bad },
      { label: `${((bin.total / profile.total) * 100).toFixed(1)}% of volume`, color: this.theme.muted },
    ];
    if (this.hoverIdx === profile.poc) rows.push({ label: "Point of control", color: PALETTE[4].a });
    else if (this.hoverIdx >= profile.valueLow && this.hoverIdx <= profile.valueHigh) {
      rows.push({ label: "Inside the value area", color: this.theme.muted });
    }
    return rows;
  }

  override updateHover(): void {
    this.hoverIdx = -1;
    const profile = this.profile();
    const box = profile && this.layout(profile);
    if (!profile || !box) return;
    const i = profile.bins.length - 1 - Math.floor((this.my - this.pad.top) / box.rowH);
    const bin = profile.bins[i];
    if (!bin || !(bin.total > 0)) return;
    this.hoverIdx = i;
  }

  override render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const profile = this.profile(true);
    const box = profile && this.layout(profile);
    if (!profile || !box) {
      this.drawEmpty("Need rows with a price and a volume");
      return;
    }
    const pad = this.pad;
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;

    ctx.fillStyle = this.ink(0.05);
    const areaTop = Math.round(box.y(profile.valueHigh));
    const areaEnd = Math.round(box.y(profile.valueLow) + box.rowH);
    fillBox(ctx, pad.left, areaTop, w, areaEnd - areaTop);
    this.drawRoundY(pad.left, pad.top, w, h, box.lo, box.hi);

    const closes = this.data.map(priceOf).filter((v) => Number.isFinite(v));
    if (closes.length > 1) {
      ctx.beginPath();
      const kept = decimateMinMax(closes.length, (i) => closes[i], Math.ceil(box.priceW * 2));
      for (const i of kept) {
        const x = pad.left + (i / (closes.length - 1)) * box.priceW;
        const y = box.yFor(closes[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = PALETTE[0].a;
      ctx.lineWidth = this.lineWidth;
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    const good = this.pale(this.theme.good, 0);
    const bad = this.pale(this.theme.bad, 1);
    for (let i = 0; i < profile.bins.length; i++) {
      const bin = profile.bins[i];
      if (!(bin.total > 0)) continue;
      const y0 = Math.round(box.y(i));
      const y1 = Math.round(box.y(i) + box.rowH);
      const size = Math.max(1, Math.round((bin.total / box.max) * box.barW));
      const up = Math.round(size * (bin.up / bin.total));
      const inside = i >= profile.valueLow && i <= profile.valueHigh;
      const height = Math.max(1, y1 - y0 - (box.rowH >= 4 ? 1 : 0));
      ctx.globalAlpha = this.tint(i, inside ? 1 : 0.45, 1, inside ? 0.5 : 0.25);
      ctx.fillStyle = good;
      if (this.strength(0) > 0) fillBox(ctx, box.barX, y0, up, height);
      ctx.fillStyle = bad;
      const start = box.barX + Math.round(up * this.presence(0));
      if (this.strength(1) > 0) fillBox(ctx, start, y0, size - up, height);
    }
    ctx.globalAlpha = 1;

    const pocY = box.y(profile.poc) + box.rowH / 2;
    if (this.strength(2) > 0) this.reference(pad.left, pocY, box.barX, pocY, this.pale(PALETTE[4].a, 2));
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillText("Close", pad.left, pad.top + h + 8);
    ctx.fillText("Volume", box.barX, pad.top + h + 8);
  }

  /** What the last frame painted. Hover and keyboard read this instead of rebuilding per pointer move. */
  private profile(rebuild = false): VolumeProfile | null {
    if (rebuild || !this.painted || this.painted.gen !== this.dataGen) {
      this.painted = { gen: this.dataGen, value: volumeProfile(this.data, this.bins, this.valueArea) };
    }
    return this.painted.value;
  }

  private layout(profile: VolumeProfile): Layout | null {
    const pad = this.pad;
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    if (!(w > 0) || !(h > 0)) return null;
    const n = profile.bins.length;
    const lo = profile.bins[0].low;
    const hi = profile.bins[n - 1].high;
    const gap = Math.min(12, w * 0.04);
    const priceW = (w - gap) * 0.56;
    const rowH = h / n;
    return {
      priceW,
      barX: Math.round(pad.left + priceW + gap),
      barW: Math.floor(w - priceW - gap),
      rowH,
      lo,
      hi,
      max: profile.bins[profile.poc].total,
      y: (i) => pad.top + (n - 1 - i) * rowH,
      yFor: (price) => pad.top + ((hi - price) / (hi - lo)) * h,
    };
  }
}
