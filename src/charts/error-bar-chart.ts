import { ChartBase, PALETTE, niceMax, minOf, maxOf, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = { label?: string; value: number; low?: number; high?: number; error?: number };

function band(row: Row): { value: number; low: number; high: number } | null {
  const value = row.value;
  if (!Number.isFinite(value)) return null;
  const err = typeof row.error === "number" && Number.isFinite(row.error) ? Math.abs(row.error) : NaN;
  const low = Number.isFinite(row.low as number)
    ? (row.low as number)
    : Number.isFinite(err)
      ? value - err
      : value;
  const high = Number.isFinite(row.high as number)
    ? (row.high as number)
    : Number.isFinite(err)
      ? value + err
      : value;
  return { value, low: Math.min(low, high, value), high: Math.max(low, high, value) };
}

/** Category points with a vertical interval. Not a range-plot of two unrelated series. */
export class ErrorBarChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Error Bar", "errorbar", { streamable: false, showStats: false, ...options });
    this.labelMode = "slot";
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 8; i++) {
      const value = 28 + ((i * 17) % 40);
      const error = 4 + (i % 4) * 2;
      this.data.push({ label: `S${i + 1}`, value, low: value - error, high: value + error });
    }
  }

  override tooltipTitle(item: Row): string {
    return item.label || "Interval";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const span = band(item);
    if (!span) return [];
    return [
      { label: `Value ${this.fmt(span.value)}`, color: PALETTE[0].a },
      { label: `${this.fmt(span.low)} – ${this.fmt(span.high)}`, color: this.theme.muted },
    ];
  }

  override updateHover(): void {
    this.hoverIdx = -1;
    const rows = this.data;
    const n = rows.length;
    const pad = this.pad;
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    if (n === 0 || !(w > 0) || !(h > 0)) return;
    const scale = this.scale(rows, h);
    if (!scale) return;
    const slot = w / n;
    let best = -1;
    let bestD = 14;
    for (let i = 0; i < n; i++) {
      const span = band(rows[i]);
      if (!span) continue;
      const x = pad.left + slot * i + slot / 2;
      const y = scale.y(span.value);
      const y0 = scale.y(span.high);
      const y1 = scale.y(span.low);
      const onWhisker =
        Math.abs(this.mx - x) <= 6 && this.my >= Math.min(y0, y1) - 3 && this.my <= Math.max(y0, y1) + 3;
      const d = Math.hypot(this.mx - x, this.my - y);
      if (onWhisker || d < bestD) {
        best = i;
        bestD = onWhisker ? 0 : d;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const ctx = this.ctx;
    const pad = this.pad;
    ctx.clearRect(0, 0, this.w, this.h);
    const rows = this.data;
    if (rows.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    const scale = this.scale(rows, h);
    if (!scale || !(w > 0)) {
      this.drawEmpty("Need finite values");
      return;
    }
    this.drawGrid(pad.left, pad.top, w, h);
    this.drawYLabels(pad.left, pad.top, h, scale.max, 5, "", "", scale.min);
    const slot = w / rows.length;
    const col = PALETTE[0];
    for (let i = 0; i < rows.length; i++) {
      const span = band(rows[i]);
      if (!span) continue;
      const x = pad.left + slot * i + slot / 2;
      const y = scale.y(span.value);
      const y0 = scale.y(span.high);
      const y1 = scale.y(span.low);
      const hot = i === this.hoverIdx;
      ctx.strokeStyle = hot ? col.a : col.b;
      ctx.lineWidth = hot ? 2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      ctx.moveTo(x - 5, y0);
      ctx.lineTo(x + 5, y0);
      ctx.moveTo(x - 5, y1);
      ctx.lineTo(x + 5, y1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, hot ? this.pointRadius + 1.5 : this.pointRadius, 0, Math.PI * 2);
      ctx.fillStyle = col.a;
      ctx.fill();
    }
    this.drawXLabels(
      pad.left,
      pad.top + h,
      w,
      rows.map((row) => row.label || ""),
    );
  }

  private scale(rows: Row[], h: number): { y: (v: number) => number; min: number; max: number } | null {
    const spans = rows.map(band).filter((span): span is NonNullable<typeof span> => span !== null);
    if (spans.length === 0) return null;
    const lo = Math.min(0, minOf(spans.map((span) => span.low)));
    const hi = niceMax(maxOf(spans.map((span) => span.high)) * 1.08);
    const span = hi - lo || 1;
    const top = this.pad.top;
    return {
      min: lo,
      max: hi,
      y: (v: number) => top + h - ((v - lo) / span) * h,
    };
  }
}
