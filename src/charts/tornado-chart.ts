/* Tornado: ranked two-sided sensitivity bars around a center baseline. */
import { ChartBase, bandLayout, fitRadius, roundRect, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = { label?: string; down?: number; up?: number };

interface Laid {
  index: number;
  y: number;
  h: number;
  left: number;
  right: number;
  cx: number;
}

export class TornadoChart extends ChartBase<Row> {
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

  private layout(): { bars: Laid[]; max: number } {
    const PAD = this.pad;
    const plotW = Math.max(0, this.w - PAD.left - PAD.right);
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
    const band = bandLayout(plotH, Math.max(rows.length, 1), 0.62);
    const cx = PAD.left + plotW / 2;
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
        left: (down / span) * (plotW / 2),
        right: (up / span) * (plotW / 2),
        cx,
      });
    }
    return { bars, max };
  }

  override updateHover(): void {
    this.hit = null;
    this.hoverIdx = -1;
    const laid = this.layout().bars;
    for (let i = 0; i < laid.length; i++) {
      const bar = laid[i];
      const onLeft =
        this.mx >= bar.cx - bar.left && this.mx <= bar.cx && this.my >= bar.y && this.my <= bar.y + bar.h;
      const onRight =
        this.mx >= bar.cx && this.mx <= bar.cx + bar.right && this.my >= bar.y && this.my <= bar.y + bar.h;
      if (!onLeft && !onRight) continue;
      this.hoverIdx = bar.index;
      this.hit = {
        datum: this.data[bar.index],
        sourceIndex: bar.index,
        seriesIndex: onRight ? 1 : 0,
        markType: "tornado",
        distancePx: 0,
        anchorX: onRight ? bar.cx + bar.right / 2 : bar.cx - bar.left / 2,
        anchorY: bar.y + bar.h / 2,
      };
      return;
    }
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
    const plotW = this.w - PAD.left - PAD.right;
    const plotH = this.h - PAD.top - PAD.bottom;
    ctx.strokeStyle = this.theme.hairline;
    ctx.beginPath();
    ctx.moveTo(PAD.left + plotW / 2, PAD.top);
    ctx.lineTo(PAD.left + plotW / 2, PAD.top + plotH);
    ctx.stroke();
    ctx.font = this.font;
    ctx.textBaseline = "middle";
    for (let i = 0; i < laid.bars.length; i++) {
      const bar = laid.bars[i];
      const hov = this.hoverIdx === bar.index;
      const r = fitRadius(bar.h, Math.max(bar.left, bar.right), this.barRadius * 0.75);
      ctx.globalAlpha = hov ? 1 : 0.9;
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
      ctx.fillStyle = this.theme.muted;
      ctx.textAlign = "right";
      ctx.fillText(String(data[bar.index].label || ""), PAD.left - 8, bar.y + bar.h / 2, 78);
    }
  }
}
