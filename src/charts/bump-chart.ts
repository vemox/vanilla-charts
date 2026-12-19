import { maxOf, ChartBase, rgba, distToSegment, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class BumpChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Bump Chart", "bumpchart", { streamable: false, showStats: false, ...options });

    this.nameSeries("values");
    this.legendFromRows = true;
    this.start();
  }

  override initData(): void {
    this.sampleNames = ["2022", "2023", "2024", "2025", "2026"];
    const teams = ["Team A", "Team B", "Team C", "Team D", "Team E"];
    const ranks: number[][] = teams.map(() => []);
    const order = teams.map((_, i) => i).sort(() => Math.random() - 0.5);
    for (let t = 0; t < this.sampleNames.length; t++) {
      order.forEach((team, at) => ranks[team].push(at + 1));
      const a = Math.floor(Math.random() * (order.length - 1));
      [order[a], order[a + 1]] = [order[a + 1], order[a]];
    }
    this.data = teams.map((label, i) => ({ label, ranks: ranks[i] }));
  }

  get periods(): string[] {
    return this.positions("ranks");
  }

  /** Lowest place on the axis. At least the number of rows. */
  private get places(): number {
    return Math.max(2, this.data.length, maxOf(this.rows().flatMap((row) => row.ranks)));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: "Rank " + item.ranks[item.ranks.length - 1], color: this.tone(item).a }];
  }

  override updateHover(): void {
    const data = this.rows();
    const PAD = this.pad;
    this.hoverIdx = -1;
    if (data.length === 0 || this.periods.length < 2) return;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const n = this.periods.length;
    const places = this.places;
    let best = -1,
      bestD = 8;
    for (let i = 0; i < data.length; i++) {
      for (let t = 0; t < n - 1; t++) {
        const x0 = PAD.left + (t / (n - 1)) * w,
          y0 = PAD.top + ((data[i].ranks[t] - 1) / (places - 1)) * h;
        const x1 = PAD.left + ((t + 1) / (n - 1)) * w,
          y1 = PAD.top + ((data[i].ranks[t + 1] - 1) / (places - 1)) * h;
        const hit = distToSegment(this.mx, this.my, x0, y0, x1, y1);
        if (hit.dist < bestD) {
          bestD = hit.dist;
          best = i;
        }
      }
    }
    this.hoverIdx = best;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const periods = this.periods;
    const n = periods.length;
    const places = this.places;
    if (n < 2) return this.drawEmpty("Need at least two periods");
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let t = 0; t < n; t++) ctx.fillText(periods[t], PAD.left + (t / (n - 1)) * w, PAD.top + h + 8);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      ctx.strokeStyle = hov ? col.a : rgba(col.a, 0.55);
      ctx.lineWidth = this.lineWidth * (hov ? 1.3 : 0.8);
      ctx.beginPath();
      for (let t2 = 0; t2 < n; t2++) {
        const x = PAD.left + (t2 / (n - 1)) * w,
          y = PAD.top + ((d.ranks[t2] - 1) / (places - 1)) * h;
        t2 === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      for (let t3 = 0; t3 < n; t3++) {
        const x2 = PAD.left + (t3 / (n - 1)) * w,
          y2 = PAD.top + ((d.ranks[t3] - 1) / (places - 1)) * h;
        ctx.beginPath();
        ctx.arc(x2, y2, hov ? 5.5 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = col.a;
        ctx.fill();
      }
    }
  }
}
