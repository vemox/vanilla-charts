import {
  type Scale,
  ChartBase,
  PALETTE,
  clamp,
  rgba,
  drawSmoothPath,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";
import { decimateMinMax, hitAreaBand } from "../lod.ts";

type Row = Record<string, any>;

/** `y`, or `value` when a row has no `y`. */
function valueOf(row: Row | undefined): number {
  const y = row?.y ?? row?.value;
  return typeof y === "number" && Number.isFinite(y) ? y : NaN;
}

export class AreaChart extends ChartBase<Row> {
  private _lodKey = "";
  private _maxKey = "";
  private _range: [number, number] = [0, 0];
  private _lodIdx: number[] = [];

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Area Chart", "area", { maxPts: 31, ...options });
    this.nameSeries([], [0]);
    this.start();
  }

  override initData(): void {
    let v = 20;
    for (let i = 0; i < this.maxPts; i++) {
      v += (Math.random() - 0.45) * 12;
      v = clamp(v, 4, 55);
      this.data.push({ x: i + 1, y: v });
    }
    this.updateStats();
  }

  override addData(): void {
    const data = this.data;
    const last = this.data.length ? data[this.data.length - 1].y : 25;
    const v = clamp(last + (Math.random() - 0.45) * 12, 4, 55);
    this.data.push({ x: this.nextX(), y: v });
    if (this.data.length > this.maxPts) this.data.shift();
    this.bumpData();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y ?? item.value), color: PALETTE[0].a }];
  }

  /** Source rows the last frame used as line vertices. */
  get vertexCount(): number {
    return this._lodIdx.length;
  }

  private lodIndices(plotW: number): number[] {
    const n = this.data.length;
    const budget = Math.max(8, Math.ceil(Math.max(plotW, 1) * 2));
    const key = this.dataGen + ":" + n + ":" + budget;
    if (key === this._lodKey) return this._lodIdx;
    const rows = this.data as Row[];
    this._lodIdx = decimateMinMax(
      n,
      (i: number) => {
        return valueOf(rows[i]);
      },
      budget,
    );
    this._lodKey = key;
    return this._lodIdx;
  }

  private domain(): Scale {
    // One pass per dataset once it is long. A short one is scanned each time, so an
    // edit in place still shows on the next update().
    const key = this.dataGen + ":" + this.data.length;
    if (this.data.length <= 5000 || key !== this._maxKey) {
      let lo = 0,
        hi = 0;
      const rows = this.data as Row[];
      for (let i = 0; i < rows.length; i++) {
        const y = valueOf(rows[i]);
        if (y > hi) hi = y;
        if (y < lo) lo = y;
      }
      this._range = [lo, hi];
      this._maxKey = key;
    }
    return this.eased(this.valueScale(this._range));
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
    const axis = this.domain();
    const rows = this.data as Row[];
    const idx = this.lodIndices(w);
    const baseline = PAD.top + h - axis.inside(0) * h;
    const hit = hitAreaBand(
      this.mx,
      this.my,
      idx,
      (i: number) => PAD.left + (i / (n - 1)) * w,
      (i: number) => PAD.top + h - axis.at(valueOf(rows[i])) * h,
      baseline,
      8,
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
      seriesIndex: 0,
      markType: "area",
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
    const axis = this.domain();
    const col = PALETTE[0];
    const n = this.data.length;
    const base = PAD.top + h - axis.inside(0) * h;
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const idx = this.lodIndices(w);
    const pts = [];
    for (let p = 0; p < idx.length; p++) {
      const i = idx[p];
      const raw = valueOf(data[i]);
      if (!Number.isFinite(raw)) continue;
      pts.push({ x: PAD.left + (i / (n - 1)) * w, y: PAD.top + h - axis.at(raw) * h });
    }
    if (pts.length < 2) {
      this.drawEmpty("Need at least two points");
      return;
    }
    const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + h);
    grad.addColorStop(0, rgba(col.a, 0.35));
    grad.addColorStop(1, rgba(col.a, 0));
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.lineTo(pts[pts.length - 1].x, base);
    ctx.lineTo(pts[0].x, base);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth;
    ctx.lineJoin = "round";
    ctx.stroke();
    if (this.hoverIdx >= 0 && this.hoverIdx < n && Number.isFinite(valueOf(data[this.hoverIdx]))) {
      const hp = {
        x: PAD.left + (this.hoverIdx / (n - 1)) * w,
        y: PAD.top + h - axis.at(valueOf(data[this.hoverIdx])) * h,
      };
      ctx.strokeStyle = rgba(col.a, 0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hp.x, PAD.top);
      ctx.lineTo(hp.x, PAD.top + h);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = this.theme.bg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = col.a;
      ctx.stroke();
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
