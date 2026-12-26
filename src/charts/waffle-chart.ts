import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  cellBox,
  largestRemainder,
  roundRect,
} from "../core.ts";

type Row = Record<string, any>;

/** Shares as 100 countable squares. Rows: `{ label, value }`. */
export class WaffleChart extends ChartBase<Row> {
  protected override picks = "rows" as const;
  protected override entrance: Entrance = "pop";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Waffle Chart", "waffle", {
      streamable: false,
      showStats: false,
      clearable: false,
      ...options,
    });
    this.legendFromRows = true;
    this.start();
  }

  override initData(): void {
    this.data = ["Rent", "Food", "Travel", "Savings"].map((label) => ({
      label,
      value: Math.round(Math.random() * 300 + 100),
    }));
  }

  /** Whole cells per row. They always add up to 100. */
  protected override rows(): Row[] {
    const rows = super.rows();
    return this.derived(rows, "", () => {
      const cells = largestRemainder(
        rows.map((row) => row.value),
        100,
      );
      return rows.map((row, i) => ({ ...row, pct: cells[i] }));
    });
  }

  override legendNames(): string[] {
    return this.rows().map((row) => `${row.label} (${row.pct}%)`);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: `${this.fmt(item.value)} — ${item.pct}%`, color: this.tone(item).a }];
  }

  override updateHover(): void {
    const data = this.rows();

    const size = Math.min(this.w, this.h) - 20;
    const cell = size / 10;
    const ox = (this.w - size) / 2,
      oy = (this.h - size) / 2;
    const col = Math.floor((this.mx - ox) / cell),
      row = Math.floor((this.my - oy) / cell);
    if (col < 0 || col > 9 || row < 0 || row > 9) {
      this.hoverIdx = -1;
      return;
    }
    const cellIdx = row * 10 + col;
    let acc = 0;
    for (let i = 0; i < this.data.length; i++) {
      acc += data[i].pct;
      if (cellIdx < acc) {
        this.hoverIdx = i;
        return;
      }
    }
    this.hoverIdx = -1;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.data.length) {
      this.drawEmpty();
      return;
    }
    const size = Math.min(this.w, this.h) - 20;
    const cell = size / 10;
    const ox = (this.w - size) / 2,
      oy = (this.h - size) / 2;
    const idxSeq = [];
    for (let i = 0; i < this.data.length; i++) for (let k = 0; k < data[i].pct; k++) idxSeq.push(i);

    for (let c = 0; c < 100; c++) {
      const row = Math.floor(c / 10),
        col = c % 10;
      const segIdx = idxSeq[c];
      const seg = data[segIdx];
      if (!seg || this.focus(segIdx) === 0) continue;
      const col2 = this.tone(seg);
      const box = cellBox(ox + col * cell, oy + row * cell, cell, cell);
      roundRect(ctx, box.x, box.y, box.w, box.h, box.r);
      ctx.globalAlpha = this.focus(segIdx);
      ctx.fillStyle = col2.a;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
