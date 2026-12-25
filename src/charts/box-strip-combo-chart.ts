import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Quartiles,
  type TooltipRow,
  clamp,
  quartiles,
} from "../core.ts";

type Row = Record<string, any>;

export class BoxStripComboChart extends ChartBase<Row> {
  protected override entrance: Entrance = "pop";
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
      const boxW = Math.min(40, slot * 0.3);
      this.whiskers(cx, boxW, yFor(s.max), yFor(s.q3), yFor(s.median), yFor(s.q1), yFor(s.min), col.a);
    }
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const col2 = this.tone(d);
      const jitter = ((i * 41) % 100) / 100 - 0.5;
      const x = PAD.left + d.cat * slot + slot * 0.72 + jitter * slot * 0.22;
      const y = PAD.top + h - axis.at(d.value) * h;
      ctx.globalAlpha = this.focus(i);
      this.dot(x, y, 3, col2.a, 1);
      ctx.globalAlpha = 1;
    }
    this.drawXLabels(PAD.left, PAD.top + h, w, cats);
  }
}
