/* Tornado: ranked two-sided sensitivity bars around a center baseline. */
import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  bandLayout,
  fitRadius,
  roundRect,
  slotAt,
  snap,
} from "../core.ts";

type Row = { label?: string; down?: number; up?: number };

interface Laid {
  index: number;
  y: number;
  h: number;
  left: number;
  right: number;
  cx: number;
}

/** Which input moves the result most, up and down. Rows: `{ label, down, up }`. */
export class TornadoChart extends ChartBase<Row> {
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Tornado Chart", "tornado", {
      streamable: false,
      showStats: false,
      padding: { left: 92 },
      ...options,
    });
    this.labelMode = "slot";
    this.start();
  }

  override initData(): void {
    this.data = [
      { label: "Price", down: 18, up: 24 },
      { label: "Volume", down: 11, up: 9 },
      { label: "Cost", down: 14, up: 6 },
      { label: "Tax", down: 4, up: 7 },
      { label: "FX", down: 9, up: 13 },
    ];
  }

  override tooltipTitle(item: Row): string {
    return String(item.label || "Factor");
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: "Down " + this.fmt(Number(item.down) || 0), color: this.theme.bad },
      { label: "Up " + this.fmt(Number(item.up) || 0), color: this.theme.good },
    ];
  }

  private layout(): { bars: Laid[]; max: number; cx: number; left: number } {
    const PAD = this.pad;
    const left = this.gutter(24);
    const plotW = Math.max(0, this.w - left - PAD.right);
    const plotH = Math.max(0, this.h - PAD.top - PAD.bottom);
    const rows = this.rows();
    const order: number[] = [];
    let max = 0;
    for (let i = 0; i < rows.length; i++) {
      order.push(i);
      const d = Math.abs(Number(rows[i].down) || 0);
      const u = Math.abs(Number(rows[i].up) || 0);
      if (d > max) max = d;
      if (u > max) max = u;
    }
    order.sort((a, b) => {
      const da = Math.max(Math.abs(Number(rows[a].down) || 0), Math.abs(Number(rows[a].up) || 0));
      const db = Math.max(Math.abs(Number(rows[b].down) || 0), Math.abs(Number(rows[b].up) || 0));
      return db - da;
    });
    const band = bandLayout(plotH, Math.max(rows.length, 1), 0.7);
    const cx = snap(left + plotW / 2);
    const bars: Laid[] = [];
    const span = max || 1;
    for (let k = 0; k < order.length; k++) {
      const index = order[k];
      const down = Math.abs(Number(rows[index].down) || 0);
      const up = Math.abs(Number(rows[index].up) || 0);
      const y = PAD.top + k * band.slot + (band.slot - band.size) / 2;
      bars.push({
        index,
        y,
        h: band.size,
        left: (down / span) * (plotW / 2) * this.growth,
        right: (up / span) * (plotW / 2) * this.growth,
        cx,
      });
    }
    return { bars, max, cx, left };
  }

  override updateHover(): void {
    const { top, bottom } = this.pad;
    const { bars } = this.layout();
    this.hoverIdx = bars[slotAt(this.my, top, this.h - top - bottom, bars.length)]?.index ?? -1;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const laid = this.layout();
    const plotH = this.h - PAD.top - PAD.bottom;
    ctx.font = this.font;
    ctx.textBaseline = "middle";
    const step = this.labelStep(plotH / laid.bars.length);
    for (let i = 0; i < laid.bars.length; i++) {
      const bar = laid.bars[i];

      const r = fitRadius(bar.h, Math.max(bar.left, bar.right), this.barRadius * 0.75);
      ctx.globalAlpha = this.focus(bar.index);
      if (bar.left > 0.5) {
        roundRect(ctx, bar.cx - bar.left, bar.y, bar.left, bar.h, { tl: r, bl: r, tr: 0, br: 0 });
        ctx.fillStyle = this.theme.bad;
        ctx.fill();
      }
      if (bar.right > 0.5) {
        roundRect(ctx, bar.cx, bar.y, bar.right, bar.h, { tl: 0, bl: 0, tr: r, br: r });
        ctx.fillStyle = this.theme.good;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (i % step !== 0) continue;
      ctx.fillStyle = this.theme.muted;
      ctx.textAlign = "right";
      ctx.fillText(this.cut(data[bar.index].label, laid.left - 14), laid.left - 10, bar.y + bar.h / 2 + 0.5);
    }
    this.rule(laid.cx, PAD.top, laid.cx, PAD.top + plotH, this.theme.hairline);
  }
}
