import { ChartBase, type ChartOptions, PALETTE, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

const REGIONS = ["a", "b", "ab"];

/**
 * Two equal circles. The numbers carry the size, not the areas. Rows have a
 * `region`: "a" and "b" hold what is outside the overlap, "ab" the overlap.
 */
export class VennDiagramChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Venn Diagram", "venn", { streamable: false, showStats: false, ...options });
    this.nameSeries(["A", "B"], [0, 5]);
    this.start();
  }

  override initData(): void {
    this.data = [
      { region: "a", label: "Mail only", value: Math.round(Math.random() * 30 + 20) },
      { region: "b", label: "App only", value: Math.round(Math.random() * 30 + 20) },
      { region: "ab", label: "Both", value: Math.round(Math.random() * 20 + 10) },
    ];
  }

  private discs(): Array<{ x: number; y: number; r: number }> {
    const r = Math.max(0, Math.min(this.w / 3.4, this.h / 2 - 12));
    return [-1, 1].map((side) => ({ x: this.w / 2 + side * r * 0.55, y: this.h / 2, r }));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: this.fmt(item.value),
        color: PALETTE[item.region === "ab" ? 1 : item.region === "a" ? 0 : 5].a,
      },
    ];
  }

  override updateHover(): void {
    const [inA, inB] = this.discs().map((d) => Math.hypot(this.mx - d.x, this.my - d.y) < d.r);
    const region = inA && inB ? "ab" : inA ? "a" : inB ? "b" : "";
    this.hoverIdx = this.rows().findIndex((row) => row.region === region);
  }

  protected override seriesOf(index: number): number {
    const at = REGIONS.indexOf(this.rows()[index]?.region);
    return at < 2 ? at : -1;
  }

  /** Fill strength of a circle: more under the pointer. */
  private regionLit(region: string): number {
    const index = this.rows().findIndex((row) => row.region === region);
    return this.tint(index, 0.4, 0.6, 0.25);
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    const rows = this.rows();
    const discs = this.discs();
    this.inOrder(2, (i) => {
      const d = discs[i];
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = this.wash(PALETTE[i === 0 ? 0 : 5].a, this.regionLit(REGIONS[i]) * this.strength(i));
      ctx.fill();
      ctx.strokeStyle = this.ink(0.4 * this.strength(i));
      ctx.lineWidth = this.css.outlineWidth;
      ctx.stroke();
    });
    const [a, b] = discs;
    const at: Record<string, number> = { a: a.x - a.r * 0.45, b: b.x + b.r * 0.45, ab: (a.x + b.x) / 2 };
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, 13);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const row of rows) {
      if (!(row.region in at)) continue;
      ctx.fillStyle = this.paleText(this.theme.fg, ["a", "b"].indexOf(row.region));
      ctx.fillText(this.short(row.value), at[row.region], a.y);
    }
  }
}
