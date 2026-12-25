import { ChartBase, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

interface Word {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
}

const WORDS = [
  "Growth",
  "Data",
  "Design",
  "Cloud",
  "Insight",
  "Speed",
  "Scale",
  "Focus",
  "Trust",
  "Value",
  "Signal",
  "Impact",
  "Vision",
  "Craft",
  "Flow",
];

/** Text size follows `value`. Words are placed largest first on a spiral. A word that finds no room is left out. */
export class WordCloudChart extends ChartBase<Row> {
  protected override morphs = false;
  private words: Word[] = [];
  private placed = "";

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Word Cloud", "wordcloud", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = WORDS.map((label) => ({
      label,
      value: Math.round(Math.random() * Math.random() * 100 + 10),
    }));
  }

  private arrange(): Word[] {
    const rows = this.rows();
    const { ctx, w, h } = this;
    const items = rows
      .map((row, index) => ({ index, value: Math.max(0, Number(row.value) || 0) }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
    const most = items[0]?.value || 1;
    const out: Word[] = [];
    for (const { index, value } of items) {
      const size = 11 + (value / most) * Math.min(38, h / 5, w / 9);
      ctx.font = this.textFont(700, size);
      const width = ctx.measureText(rows[index].label).width;
      for (let step = 0; step < 600; step++) {
        const angle = step * 0.5;
        const reach = step * 0.55;
        const x = w / 2 + Math.cos(angle) * reach * (w / h) * 0.6 - width / 2;
        const y = h / 2 + Math.sin(angle) * reach - size / 2;
        if (x < 4 || y < 4 || x + width > w - 4 || y + size > h - 4) continue;
        const clash = out.some(
          (o) => x < o.x + o.w + 5 && x + width + 5 > o.x && y < o.y + o.h + 3 && y + size + 3 > o.y,
        );
        if (clash) continue;
        out.push({ index, x, y, w: width, h: size, size });
        break;
      }
    }
    return out;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const hit = this.words.find(
      (o) => this.mx >= o.x && this.mx <= o.x + o.w && this.my >= o.y && this.my <= o.y + o.h,
    );
    this.hoverIdx = hit?.index ?? -1;
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const rows = this.rows();
    const key = `${this.w}x${this.h}:${this.textFont(700, 10)}:${rows.map((row) => `${row.label}=${row.value}`).join()}`;
    if (key !== this.placed) {
      this.placed = key;
      this.words = this.arrange();
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    for (const word of this.words) {
      const color = this.tone(rows[word.index]).a;
      ctx.font = this.textFont(700, word.size);
      ctx.globalAlpha = this.focus(word.index);
      ctx.fillStyle = color;
      ctx.fillText(rows[word.index].label, word.x, word.y);
      ctx.globalAlpha = 1;
    }
  }
}
