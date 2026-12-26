import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  maxOf,
  measureText,
  roundRect,
  snap,
} from "../core.ts";

type Row = Record<string, any>;

/** How many remain after every stage. Rows: `{ label, value }`. */
export class FunnelChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Funnel Chart", "funnel", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    const labels = ["Visitors", "Signups", "Trials", "Purchases", "Renewals"];
    let v = 1000;
    this.data = [];
    for (let i = 0; i < labels.length; i++) {
      this.data.push({ label: labels[i], value: Math.round(v) });
      v *= 0.4 + Math.random() * 0.35;
    }
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const first = this.rows()[0].value;
    const share =
      first > 0 && Number.isFinite(item.value) ? ` (${Math.round((item.value / first) * 100)}%)` : "";
    return [{ label: this.fmt(item.value) + share, color: this.tone(item).a }];
  }

  /** Names on the left, value and share on the right, bars centered between them. */
  private layout() {
    const rows = this.rows();
    const most = maxOf(rows.map((d) => d.value)) || 1;
    const left = this.gutter(24);
    const font = this.textFont(600, 11.5);
    const value = maxOf(rows.map((d) => measureText(this.ctx, font, this.short(d.value))));
    const right = Math.ceil(value) + 52;
    const top = 6;
    const slot = (this.h - 12) / Math.max(1, rows.length);
    const width = Math.max(8, this.w - left - right - 16);
    const cx = snap(left + 4 + width / 2);
    const size = Math.max(1, Math.round(Math.min(slot * 0.68, 44)));
    const bars = rows.map((d, i) => ({
      y: snap(top + slot * i + (slot - size) / 2),
      half: Math.max(0.5, Math.round(((Math.max(0, d.value) || 0) / most) * (width / 2))),
    }));
    return { left, cx, size, bars, most };
  }

  override updateHover(): void {
    const { cx, size, bars } = this.layout();
    this.hoverIdx = bars.findIndex(
      (bar) => this.my >= bar.y - 1 && this.my <= bar.y + size + 1 && Math.abs(this.mx - cx) <= bar.half + 6,
    );
  }

  override render(): void {
    const { ctx } = this;
    const rows = this.rows();
    ctx.clearRect(0, 0, this.w, this.h);
    const { left, cx, size, bars } = this.layout();
    const first = rows[0].value || 1;
    const step = this.labelStep(rows.length > 1 ? bars[1].y - bars[0].y : size);
    ctx.textBaseline = "middle";
    rows.forEach((d, i) => {
      const bar = bars[i];
      const next = bars[i + 1];
      const color = this.tone(d).a;
      const y = bar.y + size / 2 + 0.5;
      ctx.globalAlpha = this.focus(i);
      if (next) {
        // What is lost on the way to the next step.
        ctx.beginPath();
        ctx.moveTo(cx - bar.half, bar.y + size);
        ctx.lineTo(cx + bar.half, bar.y + size);
        ctx.lineTo(cx + next.half, next.y);
        ctx.lineTo(cx - next.half, next.y);
        ctx.closePath();
        ctx.fillStyle = this.wash(color, 0.18);
        ctx.fill();
      }
      roundRect(ctx, cx - bar.half, bar.y, bar.half * 2, size, 3);
      ctx.fillStyle = color;
      ctx.fill();
      if (i % step !== 0) return;
      ctx.font = this.font;
      ctx.textAlign = "right";
      ctx.fillStyle = this.theme.muted;
      ctx.fillText(this.cut(d.label, left - 14), left - 10, y);
      ctx.fillText(`${Math.round((d.value / first) * 100) || 0}%`, this.w - 6, y);
      ctx.font = this.textFont(600, 11.5);
      ctx.fillStyle = this.theme.fg;
      ctx.fillText(this.short(d.value), this.w - 44, y);
    });
    ctx.globalAlpha = 1;
  }
}
