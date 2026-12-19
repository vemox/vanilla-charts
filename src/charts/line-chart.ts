import { type Scale, ChartBase, PALETTE, type ChartOptions, type TooltipRow } from "../core.ts";
import { decimateUnion, nearestSeriesSegment } from "../lod.ts";

type Row = Record<string, any>;

/** Entry `s` of `values`. A row without `values` is one series from `y` or `value`. */
function valueOf(row: Row | undefined, s: number): number {
  const v = row?.values ? row.values[s] : s === 0 ? (row?.y ?? row?.value) : NaN;
  return typeof v === "number" && Number.isFinite(v) ? v : NaN;
}

export class LineChart extends ChartBase<Row> {
  private _lodKey = "";
  private _maxKey = "";
  private _range: [number, number] = [0, 0];
  private _lodIdx: number[] = [];

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Multi-Series Line", "line", { maxPts: 8, streamable: false, ...options });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 8; i++) {
      this.data.push({
        label: `P${i + 1}`,
        values: [150, 180, 90].map((top) => Math.round(top - Math.random() * 60)),
      });
    }
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const values: unknown[] = item.values ?? [item.y ?? item.value];
    return this.series.slice(0, 12).map((name, i) => ({
      label: values.length > 1 ? `${name}: ${this.fmt(values[i])}` : this.fmt(values[i]),
      color: PALETTE[i % PALETTE.length].a,
    }));
  }

  private seriesCount(): number {
    return Math.max(1, this.series.length);
  }

  /** Source rows the last frame used as line vertices. */
  get vertexCount(): number {
    return this._lodIdx.length;
  }

  private lodIndices(plotW: number): number[] {
    const n = this.data.length;
    const seriesN = this.seriesCount();
    const budget = Math.max(8, Math.ceil(Math.max(plotW, 1) * 2));
    const key = this.dataGen + ":" + n + ":" + seriesN + ":" + budget;
    if (key === this._lodKey) return this._lodIdx;
    const rows = this.data as Row[];
    this._lodIdx = decimateUnion(
      n,
      seriesN,
      (s: number, i: number) => {
        return valueOf(rows[i], s);
      },
      budget,
    );
    this._lodKey = key;
    return this._lodIdx;
  }

  private domain(seriesN: number): Scale {
    // One pass per dataset once it is long. A short one is scanned each time, so an
    // edit in place still shows on the next update().
    const key = this.dataGen + ":" + this.data.length + ":" + seriesN;
    if (this.data.length <= 5000 || key !== this._maxKey) {
      let lo = 0,
        hi = 0;
      const rows = this.data as Row[];
      for (let i = 0; i < rows.length; i++) {
        for (let s = 0; s < seriesN; s++) {
          const v = valueOf(rows[i], s);
          if (v > hi) hi = v;
          if (v < lo) lo = v;
        }
      }
      this._range = [lo, hi];
      this._maxKey = key;
    }
    return this.eased(this.valueScale(this._range, 1.05));
  }

  override updateHover(): void {
    const PAD = this.pad;
    this.hit = null;
    const n = this.data.length;
    if (n < 2) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right;
    const h = this.h - PAD.top - PAD.bottom;
    if (!(w > 0) || !(h > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const seriesN = this.seriesCount();
    const axis = this.domain(seriesN);
    const rows = this.data as Row[];
    const idx = this.lodIndices(w);
    const hit = nearestSeriesSegment(
      this.mx,
      this.my,
      idx,
      (i: number) => PAD.left + (i / (n - 1)) * w,
      (s: number, i: number) => PAD.top + h - axis.at(valueOf(rows[i], s)) * h,
      seriesN,
      14,
    );
    if (!hit) {
      this.hoverIdx = -1;
      return;
    }
    this.hoverIdx = hit.sourceIndex;
    const span = hit.right - hit.left;
    this.hit = {
      datum: rows[hit.sourceIndex],
      sourceIndex: hit.sourceIndex,
      sourceRange: [hit.left, hit.right],
      seriesIndex: hit.seriesIndex,
      markType: "line",
      distancePx: hit.dist,
      anchorX: hit.x,
      anchorY: hit.y,
      aggregated: span > 1,
      aggregateCount: span + 1,
    };
  }

  override render(): void {
    const data = this.data as Row[];
    const PAD = this.pad;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const seriesN = this.seriesCount();
    const axis = this.domain(seriesN);
    const n = this.data.length;
    const idx = this.lodIndices(w);
    const mark = n <= 64;
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const xAt = (i: number) => PAD.left + (i / (n - 1)) * w;
    for (let s = 0; s < seriesN; s++) {
      const col = PALETTE[s % PALETTE.length];
      ctx.beginPath();
      let open = false;
      for (let p = 0; p < idx.length; p++) {
        const i = idx[p];
        const raw = valueOf(data[i], s);
        if (!Number.isFinite(raw)) {
          open = false;
          continue;
        }
        const x = xAt(i);
        const y = PAD.top + h - axis.at(raw) * h;
        if (!open) {
          ctx.moveTo(x, y);
          open = true;
        } else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.lineJoin = "round";
      ctx.stroke();
      if (mark && this.pointRadius > 0) {
        for (let q = 0; q < n; q++) {
          const qraw = valueOf(data[q], s);
          if (!Number.isFinite(qraw)) continue;
          const hov = q === this.hoverIdx;
          ctx.beginPath();
          ctx.arc(
            xAt(q),
            PAD.top + h - axis.at(qraw) * h,
            hov ? this.pointRadius + 2 : this.pointRadius,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = col.a;
          ctx.fill();
          if (hov) {
            ctx.lineWidth = 2;
            ctx.strokeStyle = this.theme.bg;
            ctx.stroke();
          }
        }
      } else if (this.hoverIdx >= 0 && this.hoverIdx < n) {
        const hraw = valueOf(data[this.hoverIdx], s);
        if (Number.isFinite(hraw)) {
          ctx.beginPath();
          ctx.arc(xAt(this.hoverIdx), PAD.top + h - axis.at(hraw) * h, 5, 0, Math.PI * 2);
          ctx.fillStyle = this.theme.bg;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = col.a;
          ctx.stroke();
        }
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
