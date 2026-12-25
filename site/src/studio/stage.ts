import { CHART_CATEGORIES, CHART_REGISTRY, type ChartBase, type RegistryEntry } from "@vemox/vanilla-charts";
import { find, h } from "../lib/dom.js";
import { VISION, type Vision } from "./color.js";
import { GROUPS, type GroupId } from "./settings.js";
import type { Scheme, Store } from "./state.js";

type Layout = "board" | "one" | "both";

interface Scene {
  el: HTMLElement;
  grid: HTMLElement;
  scheme: Scheme;
  charts: ChartBase[];
  /** Variables set on it now. */
  set: Set<string>;
}

/** What someone points at in pick mode. */
export interface Target {
  label: string;
  group: GroupId;
  /** First settings to show. */
  names: readonly string[];
  box: DOMRect;
}

const BY_KEY = new Map(CHART_REGISTRY.map((entry) => [entry.key, entry]));
const MIX = ["line", "grouped", "donut", "candle", "heatmap", "area", "sankey", "scatter", "radar", "treemap", "kpi", "ganttchart"];
const WIDTHS: Record<string, string> = { full: "", tablet: "46rem", phone: "23rem" };

/** Parts of a card, for the outline that follows the settings. */
export const PARTS: Record<string, string> = {
  Frame: ".cc-chart",
  Header: ".cc-head",
  Plot: ".cc-plot",
  Legend: ".cc-legend",
  Statistics: ".cc-stats",
  "Overview strip": ".cc-zoom-track",
  Window: ".cc-zoom-thumb",
  Buttons: ".cc-zoom-buttons",
};

/** The same made-up rows every time, so only the style changes between two looks. */
function seeded<T>(seed: number, make: () => T): T {
  const random = Math.random;
  let state = seed * 7919 + 17;
  Math.random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  try {
    return make();
  } finally {
    Math.random = random;
  }
}

export class Stage {
  private store: Store;
  private view = find("[data-stage-view]");
  private outline = h("div", { class: "outline", hidden: true }, h("span", { class: "outline__label" }));
  private scenes: Scene[] = [];
  private layout: Layout = "board";
  private group: GroupId = "start";
  /** Chosen by hand. Empty: the group decides. */
  private family = "";
  private single = "line";
  private seed = 1;
  private bare = false;
  private frame = 0;
  private holding = 0;
  private over = false;
  private onPick: (target: Target) => void;
  private picking = false;
  private pickButton = find<HTMLButtonElement>("[data-pick]");
  private select = find<HTMLSelectElement>("[data-stage-charts]");

  constructor(store: Store, onPick: (target: Target) => void) {
    this.store = store;
    this.onPick = onPick;
    this.single = matchMedia("(width < 64rem)").matches ? "grouped" : "line";
    if (matchMedia("(width < 64rem)").matches) this.layout = "one";
    document.body.append(this.outline);
    this.filters();
    this.tools();
    this.mount();
    store.listen(() => this.refresh());
    // Switching the page theme sets all charts to it. The scenes keep their own.
    new MutationObserver(() => {
      for (const scene of this.scenes) for (const chart of scene.charts) chart.setTheme(scene.scheme);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  /** The panel shows another group. The board follows with charts that show its settings. */
  show(group: GroupId): void {
    if (group === this.group) return;
    this.group = group;
    if (this.family === "" || this.layout !== "board" || group === "zoom" || group === "card") this.mount();
    else this.hold(500);
  }

  /** Show the library defaults instead of the style. */
  compare(on: boolean): void {
    this.bare = on;
    this.apply();
  }

  replay(): void {
    for (const chart of this.charts()) chart.replay();
  }

  /** Outline a part of the first card, or nothing. */
  point(selector: string | null): void {
    if (this.picking) return;
    const card = this.scenes.find(({ scheme }) => scheme === this.store.scheme)?.grid.firstElementChild;
    const el = selector ? card?.querySelector(selector) : null;
    if (!el || el.getBoundingClientRect().height === 0) this.outline.hidden = true;
    else this.frameAt(el.getBoundingClientRect(), "");
  }

  private charts(): ChartBase[] {
    return this.scenes.flatMap(({ charts }) => charts);
  }

  private keys(): readonly string[] {
    if (this.layout === "one") return [this.single];
    if (this.layout === "both") return (GROUPS.find(({ id }) => id === this.group)?.charts ?? MIX).slice(0, 4);
    if (this.family === "mix") return MIX;
    if (this.family) return CHART_REGISTRY.filter(({ category }) => category === this.family).map(({ key }) => key);
    return GROUPS.find(({ id }) => id === this.group)?.charts ?? MIX;
  }

  private mount(): void {
    for (const chart of this.charts()) chart.destroy();
    const schemes: Scheme[] = this.layout === "both" ? ["dark", "light"] : [this.store.scheme];
    this.view.dataset.layout = this.layout;
    this.scenes = schemes.map((scheme) => {
      const grid = h("div", { class: "scene__grid" });
      const name = this.layout === "both" && h("p", { class: "scene__name" }, scheme === "dark" ? "Dark" : "Light");
      return { el: h("div", { class: "scene", "data-scheme": scheme }, name, grid), grid, scheme, charts: [], set: new Set<string>() };
    });
    this.view.replaceChildren(...this.scenes.map(({ el }) => el));
    // The style is in place before a chart is drawn for the first time.
    this.apply();
    const entries = this.keys().flatMap((key) => BY_KEY.get(key) ?? []);
    for (const scene of this.scenes) entries.forEach((entry, i) => scene.charts.push(this.make(entry, scene, i)));
    this.view.scrollTop = 0;
    this.options();
    this.hold(900);
  }

  private make(entry: RegistryEntry, scene: Scene, index: number): ChartBase {
    const cell = h("div", { class: "scene__cell" });
    scene.grid.append(cell);
    const wide = this.layout === "one";
    const chart = seeded(this.seed + index * 31, () => {
      return new entry.Ctor(cell, {
        theme: scene.scheme,
        sample: true,
        zoom: this.group === "zoom" || (wide && this.group === "start"),
        showStats: this.group === "card",
      }) as unknown as ChartBase;
    });
    chart.streamable = false;
    if (this.group === "zoom") chart.zoomTo(Math.floor(chart.rowCount * 0.25), Math.floor(chart.rowCount * 0.7));
    if (this.group === "card" && index === 0) chart.setStatus("Live", true);
    return chart;
  }

  private refresh(): void {
    if (this.layout !== "both" && this.scenes[0].scheme !== this.store.scheme) {
      this.mount();
      return;
    }
    // A drag sends many values for one frame.
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.apply();
    });
  }

  private apply(): void {
    for (const scene of this.scenes) {
      const vars = this.bare ? {} : this.store.vars(scene.scheme);
      for (const name of scene.set) if (!(name in vars)) scene.el.style.removeProperty(`--charts-${name}`);
      for (const [name, value] of Object.entries(vars)) scene.el.style.setProperty(`--charts-${name}`, value);
      scene.set = new Set(Object.keys(vars));
      for (const chart of scene.charts) chart.restyle();
    }
    if (this.holding > 0) requestAnimationFrame(() => this.touch());
  }

  /** Keep the pointer on a mark while someone styles the tooltip or the hover. */
  private hold(after = 0): void {
    clearTimeout(this.holding);
    this.holding = 0;
    const wanted = (this.group === "tooltip" || this.group === "hover") && !this.over;
    if (wanted) this.holding = window.setTimeout(() => this.touch(), after);
    else if (!this.over) this.release();
  }

  private release(): void {
    for (const chart of this.charts()) if (chart.hoverIdx >= 0) this.send(chart, "pointerleave", 0, 0);
  }

  private send(chart: ChartBase, type: string, clientX: number, clientY: number): void {
    chart.canvas?.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerType: "mouse" }));
  }

  private touch(): void {
    if (this.over || this.picking || (this.group !== "tooltip" && this.group !== "hover")) return;
    const chart = this.scenes.find(({ scheme }) => scheme === this.store.scheme)?.charts[0];
    if (!chart?.canvas) return;
    const box = chart.canvas.getBoundingClientRect();
    const area = this.view.getBoundingClientRect();
    if (box.top + box.height * 0.5 < area.top || box.top + box.height * 0.5 > area.bottom) return this.release();
    for (const x of [0.52, 0.42, 0.62, 0.3]) {
      for (const y of [0.45, 0.6, 0.75]) {
        this.send(chart, "pointermove", box.left + box.width * x, box.top + box.height * y);
        if (chart.hoverIdx >= 0) return;
      }
    }
  }

  private filters(): void {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "vision");
    svg.setAttribute("aria-hidden", "true");
    for (const [name, m] of Object.entries(VISION)) {
      const filter = document.createElementNS(ns, "filter");
      filter.id = `vision-${name}`;
      const matrix = document.createElementNS(ns, "feColorMatrix");
      matrix.setAttribute("values", `${m[0]} ${m[1]} ${m[2]} 0 0 ${m[3]} ${m[4]} ${m[5]} 0 0 ${m[6]} ${m[7]} ${m[8]} 0 0 0 0 0 1 0`);
      filter.append(matrix);
      svg.append(filter);
    }
    document.body.append(svg);
  }

  /** What the chart list offers depends on the layout. */
  private options(): void {
    const option = (value: string, label: string) => h("option", { value }, label);
    this.select.disabled = this.layout === "both";
    if (this.layout === "one") {
      this.select.replaceChildren(
        ...CHART_CATEGORIES.map((name) => {
          const group = h("optgroup", { label: name });
          group.append(...CHART_REGISTRY.filter(({ category }) => category === name).map(({ key, title }) => option(key, title)));
          return group;
        }),
      );
      this.select.value = this.single;
    } else {
      this.select.replaceChildren(option("", "Fit the settings"), option("mix", "Everyday mix"), ...CHART_CATEGORIES.map((name) => option(name, name)));
      this.select.value = this.layout === "both" ? "" : this.family;
    }
  }

  private tools(): void {
    const layouts = document.querySelectorAll<HTMLInputElement>("[name=stage-layout]");
    for (const input of layouts) {
      input.checked = input.value === this.layout;
      input.addEventListener("change", () => {
        this.layout = input.value as Layout;
        this.mount();
      });
    }
    this.select.addEventListener("change", () => {
      if (this.layout === "one") this.single = this.select.value;
      else this.family = this.select.value;
      this.mount();
    });
    const width = find<HTMLSelectElement>("[data-stage-width]");
    width.addEventListener("change", () => this.view.style.setProperty("--scene-width", WIDTHS[width.value] || "none"));
    const vision = find<HTMLSelectElement>("[data-stage-vision]");
    vision.addEventListener("change", () => {
      const kind = vision.value as Vision;
      const filter = kind === "normal" ? "none" : `url(#vision-${kind})`;
      this.view.style.filter = filter;
      // The tooltip is a child of body.
      document.body.style.setProperty("--vision", filter);
    });
    find("[data-replay]").addEventListener("click", () => this.replay());
    find("[data-new-rows]").addEventListener("click", () => {
      this.seed += 1;
      for (const scene of this.scenes) scene.charts.forEach((chart, i) => seeded(this.seed + i * 31, () => chart.sample()));
    });

    this.view.addEventListener("pointerenter", () => {
      this.over = true;
      clearTimeout(this.holding);
    });
    this.view.addEventListener("pointerleave", () => {
      this.over = false;
      if (this.picking) this.outline.hidden = true;
      this.hold(300);
    });
    this.view.addEventListener("scroll", () => {
      this.outline.hidden = true;
      if (!this.over) this.hold(120);
    }, { passive: true });

    this.pickButton.addEventListener("click", () => this.pick(!this.picking));
    this.view.addEventListener("pointermove", (event) => {
      if (!this.picking) return;
      const target = this.targetAt(event);
      if (target) this.frameAt(target.box, target.label);
      else this.outline.hidden = true;
    });
    // In pick mode a press chooses. It must not start a zoom or press a button of a chart.
    for (const type of ["pointerdown", "click", "dblclick"] as const) {
      this.view.addEventListener(
        type,
        (event) => {
          if (!this.picking) return;
          event.preventDefault();
          event.stopPropagation();
          if (type !== "click") return;
          const target = this.targetAt(event as MouseEvent);
          if (!target) return;
          this.pick(false);
          this.onPick(target);
        },
        { capture: true },
      );
    }
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.picking) this.pick(false);
    });
  }

  pick(on: boolean): void {
    this.picking = on;
    this.pickButton.setAttribute("aria-pressed", String(on));
    this.view.toggleAttribute("data-picking", on);
    this.outline.hidden = true;
  }

  private frameAt(box: DOMRect, label: string): void {
    const { style } = this.outline;
    style.left = `${Math.round(box.left)}px`;
    style.top = `${Math.round(box.top)}px`;
    style.width = `${Math.round(box.width)}px`;
    style.height = `${Math.round(box.height)}px`;
    const text = this.outline.firstElementChild as HTMLElement;
    text.textContent = label;
    text.hidden = label === "";
    this.outline.hidden = false;
  }

  private targetAt(event: MouseEvent): Target | null {
    const el = event.target as Element;
    const card = el.closest(".cc-chart");
    if (!card) return null;
    const make = (selector: string, label: string, group: GroupId, ...names: string[]): Target | null => {
      const part = el.closest(selector);
      return part && { label, group, names, box: part.getBoundingClientRect() };
    };
    const outside =
      make(".cc-zoom-buttons", "Zoom buttons", "zoom", "zoom-button-size") ??
      make(".cc-zoom", "Overview strip", "zoom", "zoom-height") ??
      make(".cc-status", "Status chip", "card", "status-color") ??
      make(".cc-head h3", "Title", "card", "title-size") ??
      make(".cc-head", "Header", "card", "header-background") ??
      make(".cc-legend", "Legend", "card", "legend-align") ??
      make(".cc-stats", "Statistics", "card", "stats-size");
    if (outside) return outside;
    const chart = this.charts().find((one) => one.card === card);
    const canvas = card.querySelector("canvas.cc-canvas");
    if (!chart || !canvas || !el.closest(".cc-plot")) return make(".cc-chart", "Card", "card", "border-radius");
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const { left, right, top, bottom } = chart.pad;
    const plot = new DOMRect(box.left + left, box.top + top, box.width - left - right, box.height - top - bottom);
    if (chart.hoverIdx >= 0) return this.marks(chart, plot);
    if (x < left) return { label: "Axis text", group: "text", names: ["font-size"], box: new DOMRect(box.left, box.top, left, box.height) };
    if (y > box.height - bottom) return { label: "Axis text", group: "text", names: ["font-size"], box: new DOMRect(box.left, plot.bottom, box.width, bottom) };
    return { label: "Grid and zero line", group: "lines", names: ["grid-width", "axis-width", "grid-dash"], box: plot };
  }

  /** The settings that matter most for the marks of a chart. */
  private marks(chart: ChartBase, box: DOMRect): Target {
    const { key } = chart;
    const to = (label: string, group: GroupId, ...names: string[]): Target => ({ label, group, names, box });
    if (/line|area|radar|cdf|density|spark|kpi/.test(key)) return to("Lines and fills", "lines", "line-width");
    if (/candle|ohlc|price|renko|heikin/.test(key)) return to("Candles", "marks", "candle-max-width");
    if (/heat|matrix|waffle|tree|icicle|hist2d|corr|cohort|icon/.test(key)) return to("Cells", "marks", "gap", "cell-radius");
    if (/donut|gauge|pie|ring|radial|sunburst|rose/.test(key)) return to("Rings", "marks", "donut-thickness", "gap");
    if (/bar|bullet|waterfall|pareto|funnel|gantt|group|stack|tornado|likert|histogram/.test(key)) return to("Bars", "marks", "bar-radius", "bar-ratio");
    return to("Series colors", "palette", "series-1");
  }
}
