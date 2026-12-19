import {
  quartiles,
  type Quartiles,
  ChartBase,
  PALETTE,
  clamp,
  rgba,
  roundRect,
  fitRadius,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class BoxStripComboChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Box + Strip Combo", "boxstripcombo", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.labelMode = "slot";
    this.yField = "value";
    this.start();
  }

  override initData(): void {
    this.data = [];
    ["Control", "A", "B", "C"].forEach((category, c) => {
      const center = 30 + c * 15 + Math.random() * 10;
      for (let i = 0; i < 16; i++)
        this.data.push({ category, value: clamp(center + (Math.random() - 0.5) * 40, 4, 96) });
    });
  }

  override shape(row: Row, index: number): Row {
    const cat = this.place("category", row.category ?? row.cat, this.options.categories);
    return { ...super.shape(row, index), cat, idx: cat };
  }

  get cats(): string[] {
    return this.names("category");
  }

  private stats(cat: number): Quartiles | null {
    return quartiles(
      this.rows()
        .filter((d) => d.cat === cat)
        .map((d) => d.value),
    );
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;

    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const n = this.cats.length;
    const slot = w / n;
    const axis = this.yScale();
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const jitter = ((i * 41) % 100) / 100 - 0.5;
      const x = PAD.left + d.cat * slot + slot * 0.72 + jitter * slot * 0.22;
      const y = PAD.top + h - axis.at(d.value) * h;
      const dist = Math.hypot(this.mx - x, this.my - y);
      if (dist < 6 && dist < bestD) {
        bestD = dist;
        best = i;
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.yScale();
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const cats = this.cats;
    const n = cats.length;
    const slot = w / n;
    const yFor = (v: number) => PAD.top + h - axis.at(v) * h;
    for (let c = 0; c < n; c++) {
      const s = this.stats(c);
      if (!s) continue;
      const col = PALETTE[c % PALETTE.length];
      const cx = PAD.left + c * slot + slot * 0.32;
      const boxW = slot * 0.3;
      ctx.strokeStyle = col.a;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, yFor(s.min));
      ctx.lineTo(cx, yFor(s.q1));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, yFor(s.q3));
      ctx.lineTo(cx, yFor(s.max));
      ctx.stroke();
      ctx.fillStyle = rgba(col.a, 0.25);
      const boxH = yFor(s.q1) - yFor(s.q3);
      const rr = fitRadius(boxW, boxH, 3);
      roundRect(ctx, cx - boxW / 2, yFor(s.q3), boxW, boxH, rr);
      ctx.fill();
      ctx.strokeStyle = col.a;
      roundRect(ctx, cx - boxW / 2, yFor(s.q3), boxW, boxH, rr);
      ctx.stroke();
      ctx.strokeStyle = this.theme.fg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - boxW / 2, yFor(s.median));
      ctx.lineTo(cx + boxW / 2, yFor(s.median));
      ctx.stroke();
    }
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col2 = this.tone(d);
      const jitter = ((i * 41) % 100) / 100 - 0.5;
      const x = PAD.left + d.cat * slot + slot * 0.72 + jitter * slot * 0.22;
      const y = PAD.top + h - axis.at(d.value) * h;
      ctx.beginPath();
      ctx.arc(x, y, hov ? 5.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col2.a, hov ? 1 : 0.6);
      ctx.fill();
    }
    this.drawXLabels(PAD.left, PAD.top + h, w, cats);
  }
}
