import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  REACH,
  type Scale,
  type TooltipRow,
  fixedScale,
  niceScale,
  rgba,
} from "../core.ts";
import { buildScreenGrid, nearestInGrid, type ScreenGrid } from "../lod.ts";

type Row = Record<string, any>;

const DENSE = 2000;

/** Two values per point. Bins to the screen when dense. Rows: `{ x, y, group }`. */
export class ScatterPlotChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "pop";
  private _scaleKey = "";
  private _scale: { x: Scale; y: Scale } = { x: niceScale(0, 1), y: niceScale(0, 1) };
  private _groupKey = "";
  private _groups: { names: string[]; slots: Map<unknown, number> } = { names: [], slots: new Map() };
  private _gridKey = "";
  private _grid: ScreenGrid | null = null;
  private _leadKey = "";
  private _leads = new Int32Array(0);

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Scatter Plot", "scatter", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 42 }, (_, i) => {
      const group = i % 3;
      return {
        x: 20 + group * 22 + Math.random() * 34,
        y: 70 - group * 18 + Math.random() * 30,
        group: "Group " + "ABC"[group],
      };
    });
  }

  /** Group names in order of appearance, from one pass per dataset. */
  private groups(): { names: string[]; slots: Map<unknown, number> } {
    const key = this.dataGen + ":" + this.data.length;
    if (key === this._groupKey) return this._groups;
    const names = [...(this.options.series ?? [])];
    const slots = new Map<unknown, number>(names.map((name, i) => [name, i]));
    for (const { group } of this.data as Row[]) {
      if (group == null || slots.has(group)) continue;
      if (typeof group === "number" && names[group] != null) slots.set(group, group);
      else {
        slots.set(group, names.length);
        names.push(typeof group === "number" ? `Group ${group + 1}` : String(group));
      }
    }
    this._groupKey = key;
    this._groups = { names, slots };
    return this._groups;
  }

  override legendNames(): string[] {
    const { names } = this.groups();
    return names.length > 1 || this.options.series ? names : [];
  }

  private slot(row: Row): number {
    return this.groups().slots.get(row.group) ?? 0;
  }

  protected override seriesOf(index: number): number {
    return this.slot(this.data[index] as Row);
  }

  override tooltipTitle(item: Row): string {
    const { names } = this.groups();
    const label = item._raw ? item._raw.label : item.label;
    return label ?? names[this.slot(item)] ?? "";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: `X ${this.fmt(item.x)}, Y ${this.fmt(item.y)}`,
        color: this.tone({ idx: this.slot(item), color: item.color }).a,
      },
    ];
  }

  private extents(): { x: Scale; y: Scale } {
    const key = this.dataGen + ":" + this.data.length;
    if (key === this._scaleKey && this.data.length > 5000) return this._scale;
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    const rows = this.data as Row[];
    for (let i = 0; i < rows.length; i++) {
      const x = rows[i].x,
        y = rows[i].y;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const { xDomain, yDomain } = this.options;
    this._scale = {
      x: xDomain ? fixedScale(xDomain[0], xDomain[1]) : niceScale(minX, maxX),
      y: yDomain ? fixedScale(yDomain[0], yDomain[1]) : niceScale(minY, maxY),
    };
    this._scaleKey = key;
    return this._scale;
  }

  private project(i: number, w: number, h: number, scale = this._scale): { x: number; y: number } | null {
    const d = this.data[i] as Row;
    if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return null;
    if (this.alone >= 0 && this.slot(d) !== this.alone) return null;
    return { x: this.pad.left + scale.x.at(d.x) * w, y: this.pad.top + h - scale.y.at(d.y) * h };
  }

  private get alone(): number {
    const index = this.selected?.index ?? -1;
    return this.hides(index === 0 ? 1 : 0) ? index : -1;
  }

  private leads(grid: ScreenGrid): Int32Array {
    const top = this.selected?.index ?? -1;
    const key = `${this._gridKey}:${top}`;
    if (key === this._leadKey) return this._leads;
    const { counts, offsets, indices } = grid;
    const leads = new Int32Array(counts.length).fill(-1);
    for (let id = 0; id < counts.length; id++) {
      if (counts[id] === 0) continue;
      leads[id] = indices[offsets[id]];
      if (top < 0) continue;
      for (let k = offsets[id]; k < offsets[id + 1]; k++) {
        if (this.slot(this.data[indices[k]] as Row) !== top) continue;
        leads[id] = indices[k];
        break;
      }
    }
    this._leadKey = key;
    this._leads = leads;
    return leads;
  }

  private grid(w: number, h: number): ScreenGrid {
    const PAD = this.pad;
    const key =
      this.dataGen + ":" + this.data.length + ":" + Math.round(w) + "x" + Math.round(h) + ":" + this.alone;
    if (this._grid && key === this._gridKey) return this._grid;
    this._grid = buildScreenGrid(
      this.data.length,
      (i: number) => {
        const p = this.project(i, w, h);
        return p ? p.x : NaN;
      },
      (i: number) => {
        const p = this.project(i, w, h);
        return p ? p.y : NaN;
      },
      PAD.left,
      PAD.top,
      w,
      h,
      4,
    );
    this._gridKey = key;
    return this._grid;
  }

  override updateHover(): void {
    const PAD = this.pad;
    this.hit = null;
    this.extents();
    const n = this.data.length;
    if (n === 0) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (n > DENSE) {
      const grid = this.grid(w, h);
      const found = nearestInGrid(
        grid,
        this.mx,
        this.my,
        8,
        (i: number) => {
          const p = this.project(i, w, h);
          return p ? p.x : NaN;
        },
        (i: number) => {
          const p = this.project(i, w, h);
          return p ? p.y : NaN;
        },
      );
      if (!found) {
        this.hoverIdx = -1;
        return;
      }
      const pt = this.project(found.index, w, h);
      this.hoverIdx = found.index;
      this.hit = {
        datum: this.data[found.index],
        sourceIndex: found.index,
        seriesIndex: this.slot(this.data[found.index] as Row),
        markType: "scatter",
        distancePx: found.dist,
        anchorX: pt ? pt.x : this.mx,
        anchorY: pt ? pt.y : this.my,
        aggregated: found.aggregateCount > 1,
        aggregateCount: found.aggregateCount,
      };
      return;
    }
    let best = -1,
      bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const p = this.project(i, w, h);
      if (!p) continue;
      const d = Math.hypot(this.mx - p.x, this.my - p.y);
      if (d < REACH && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.hoverIdx = best;
    if (best >= 0) {
      const hp = this.project(best, w, h);
      this.hit = {
        datum: this.data[best],
        sourceIndex: best,
        seriesIndex: this.slot(this.data[best] as Row),
        markType: "scatter",
        distancePx: bestD,
        anchorX: hp ? hp.x : this.mx,
        anchorY: hp ? hp.y : this.my,
      };
    }
  }

  override render(): void {
    const data = this.data as Row[];
    const PAD = this.pad;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const scale = this.extents();
    this.drawYAxis(PAD.left, PAD.top, w, h, scale.y);
    const n = this.data.length;
    if (n > DENSE) {
      const grid = this.grid(w, h);
      let maxC = 1;
      for (let c = 0; c < grid.counts.length; c++) if (grid.counts[c] > maxC) maxC = grid.counts[c];
      const leads = this.leads(grid);
      const draw = (id: number) => {
        const count = grid.counts[id];
        if (count === 0) return;
        const i = leads[id];
        const d = data[i];
        const s = this.slot(d);
        const col = this.tone({ idx: s, color: d.color });
        const p = this.project(i, w, h);
        if (!p) return;
        const alpha = 0.45 + 0.5 * Math.min(1, Math.log(count + 1) / Math.log(maxC + 1));
        ctx.beginPath();
        ctx.arc(p.x, p.y, count > 8 ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = rgba(col.a, alpha * this.strength(s));
        ctx.fill();
      };
      this.inOrder(grid.counts.length, draw, (id) => (leads[id] < 0 ? -1 : this.slot(data[leads[id]])));
      if (this.hoverIdx >= 0) {
        const hp = this.project(this.hoverIdx, w, h);
        const hd = data[this.hoverIdx];
        if (hp && hd) {
          const hc = this.tone({ idx: this.slot(hd), color: hd.color });
          this.dot(hp.x, hp.y, 5, hc.a, 2);
        }
      }
    } else {
      const draw = (j: number) => {
        const row = data[j];
        const paint = this.tone({ idx: this.slot(row), color: row.color });
        const q = this.project(j, w, h);
        if (!q) return;
        ctx.globalAlpha = this.focus(j);
        this.dot(q.x, q.y, 4.5, this.pale(paint.a, this.slot(row)), 1);
        ctx.globalAlpha = 1;
      };
      this.inOrder(n, draw, (j) => this.slot(data[j]));
    }
    this.drawXAxis(PAD.left, PAD.top + h, w, scale.x);
  }
}
