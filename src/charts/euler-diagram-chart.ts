import { ChartBase, type ChartOptions, PALETTE, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

interface Disc {
  x: number;
  y: number;
  r: number;
}

const REGIONS = ["a", "b", "ab"];

/**
 * Two circles whose areas and overlap follow the values. Rows have a `region`:
 * "a" and "b" hold what is outside the overlap, "ab" the overlap.
 */
export class EulerDiagramChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Euler Diagram", "euler", { streamable: false, showStats: false, ...options });
    this.nameSeries(["A", "B"], [0, 5]);
    this.start();
  }

  override initData(): void {
    this.data = [
      { region: "a", label: "Mail only", value: Math.round(Math.random() * 40 + 60) },
      { region: "b", label: "App only", value: Math.round(Math.random() * 20 + 10) },
      { region: "ab", label: "Both", value: Math.round(Math.random() * 10 + 5) },
    ];
  }

  private size(region: string): number {
    return Math.max(0, Number(this.rows().find((row) => row.region === region)?.value) || 0);
  }

  private discs(): [Disc, Disc] {
    const [a, b, both] = REGIONS.map((region) => this.size(region));
    const ra = Math.sqrt((a + both) / Math.PI);
    const rb = Math.sqrt((b + both) / Math.PI);
    // The overlap shrinks as the centers move apart, so bisection finds the distance.
    let near = Math.abs(ra - rb);
    let far = ra + rb;
    for (let i = 0; i < 40; i++) {
      const mid = (near + far) / 2;
      if (lens(ra, rb, mid) > both) near = mid;
      else far = mid;
    }
    const gap = both > 0 ? (near + far) / 2 : (ra + rb) * 1.05;
    const left = Math.min(-ra, gap - rb);
    const right = Math.max(ra, gap + rb);
    const unit = Math.max(
      0,
      Math.min((this.w - 40) / (right - left || 1), (this.h - 24) / (2 * Math.max(ra, rb) || 1)),
    );
    const x0 = this.w / 2 - ((left + right) / 2) * unit;
    return [
      { x: x0, y: this.h / 2, r: ra * unit },
      { x: x0 + gap * unit, y: this.h / 2, r: rb * unit },
    ];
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
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, 12);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const spans: Array<[string, number, number]> = [
      ["a", a.x - a.r, Math.min(a.x + a.r, b.x - b.r)],
      ["b", Math.max(b.x - b.r, a.x + a.r), b.x + b.r],
      ["ab", Math.max(a.x - a.r, b.x - b.r), Math.min(a.x + a.r, b.x + b.r)],
    ];
    for (const [region, from, to] of spans) {
      const text = this.short(this.size(region));
      ctx.fillStyle = this.paleText(this.theme.fg, ["a", "b"].indexOf(region));
      if (to - from > ctx.measureText(text).width + 4) ctx.fillText(text, (from + to) / 2, a.y);
    }
  }
}

/** Area shared by two circles with centers `d` apart. */
function lens(a: number, b: number, d: number): number {
  if (d >= a + b) return 0;
  if (d <= Math.abs(a - b)) return Math.PI * Math.min(a, b) ** 2;
  const x = (d * d + a * a - b * b) / (2 * d);
  const half = Math.sqrt(Math.max(0, a * a - x * x));
  return a * a * Math.acos(x / a) + b * b * Math.acos((d - x) / b) - d * half;
}
