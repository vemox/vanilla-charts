import {
  ChartBase,
  measureText,
  layoutArcs,
  arcGap,
  angleInSpan,
  fillWedge,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class DonutChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Donut Chart", "donut", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    const names = ["Product", "Services", "Licenses", "Support"];
    this.data = names.map((label) => ({ label, value: Math.round(Math.random() * 250 + 120) }));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const data = this.rows();

    const total = data.reduce((a, b) => a + b.value, 0);
    return [
      {
        label: this.fmt(item.value) + " — " + Math.round((item.value / total) * 100) + "%",
        color: this.tone(item).a,
      },
    ];
  }

  private donutGeom() {
    const data = this.rows();

    let labelW = 0;
    for (let k = 0; k < data.length; k++)
      labelW = Math.max(
        labelW,
        measureText(this.ctx, this.textFont(600, 11), String(data[k].label)),
        measureText(this.ctx, this.font, this.short(data[k].value) + " — 100%"),
      );
    const gutter = Math.min(118, Math.max(28, this.w * 0.18));
    const rOuter = Math.max(18, Math.min(this.w / 2 - gutter, this.w / 2 - labelW - 12, this.h / 2 - 28));
    return { cx: this.w / 2, cy: this.h / 2 + 4, rOuter: rOuter, rInner: rOuter * 0.58, labelW: labelW };
  }

  override updateHover(): void {
    const data = this.rows();

    const G = this.donutGeom();
    const dx = this.mx - G.cx,
      dy = this.my - G.cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < G.rInner || dist > G.rOuter) {
      this.hoverIdx = -1;
      return;
    }
    const ang = Math.atan2(dy, dx);
    const spans = layoutArcs(
      data.map((d: Row) => d.value),
      { gap: arcGap((G.rOuter + G.rInner) / 2, 1.6) },
    );
    for (let i = 0; i < spans.length; i++) {
      if (angleInSpan(ang, spans[i].a0, spans[i].a1)) {
        this.hoverIdx = spans[i].index;
        return;
      }
    }
    this.hoverIdx = -1;
  }

  override render(): void {
    const data = this.rows();
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const G = this.donutGeom();
    const cx = G.cx,
      cy = G.cy,
      rOuter = G.rOuter,
      rInner = G.rInner;
    const total = data.reduce((a, b) => a + (b.value > 0 ? b.value : 0), 0);
    const spans = layoutArcs(
      data.map((d: Row) => d.value),
      { gap: arcGap((rOuter + rInner) / 2, 1.6) },
    );
    if (!spans.length || !(total > 0)) {
      this.drawEmpty();
      return;
    }
    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      const hov = span.index === this.hoverIdx;
      const col = this.tone(data[span.index]);
      const grad = ctx.createLinearGradient(cx - rOuter, cy - rOuter, cx + rOuter, cy + rOuter);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      fillWedge(ctx, cx, cy, rInner, rOuter, span.a0, span.a1, grad);
      if (hov) fillWedge(ctx, cx, cy, rInner, rOuter, span.a0, span.a1, this.highlight);
      const mid = (span.a0 + span.a1) / 2;
      const row = data[span.index];
      const lx1 = cx + Math.cos(mid) * (rOuter + 8),
        ly1 = cy + Math.sin(mid) * (rOuter + 8);
      let lx2 = cx + Math.cos(mid) * (rOuter + 22),
        ly2 = cy + Math.sin(mid) * (rOuter + 22);
      const textRight = Math.cos(mid) >= 0;
      // Labels stay on the canvas. The leader shortens before the text clips.
      const lx3 = textRight ? Math.min(lx2 + 26, this.w - G.labelW - 6) : Math.max(lx2 - 26, G.labelW + 6);
      lx2 = textRight ? Math.min(lx2, lx3) : Math.max(lx2, lx3);
      ctx.strokeStyle = this.theme.hairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx1, ly1);
      ctx.lineTo(lx2, ly2);
      ctx.lineTo(lx3, ly2);
      ctx.stroke();
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 11);
      ctx.textAlign = textRight ? "left" : "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(this.cut(row.label, G.labelW + 4, ctx.font), lx3 + (textRight ? 4 : -4), ly2 - 2);
      ctx.fillStyle = this.theme.muted;
      ctx.font = FONT;
      ctx.textBaseline = "top";
      ctx.fillText(
        this.short(row.value) + " — " + Math.round((row.value / total) * 100) + "%",
        lx3 + (textRight ? 4 : -4),
        ly2 + 2,
      );
    }
  }
}
