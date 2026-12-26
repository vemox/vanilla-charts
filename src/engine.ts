import { clearTextCache } from "./draw.ts";
import type { ChartPhase, ErrorReporter } from "./types.ts";

export interface EngineChart {
  alive: boolean;
  visible: boolean;
  dirty: boolean;
  streamable: boolean;
  simActive?: boolean;
  /** The chart is on screen for certain, not only by default. */
  seen?: boolean;
  /** Move on to the time `ts`. Returns true while there is more to come. */
  animate?(ts: number): boolean;
  /** Jump to the end of every movement. */
  settle?(): void;
  wrap: HTMLElement;
  addData(): void;
  updateStats(): void;
  /** Read the CSS variables again on the next draw. */
  restyle?(): void;
  tick?(ts: number): void;
  render(): void;
  flushPending?(): number;
  drawError(): void;
  resize(box?: DeviceBox): void;
  reportError(error: unknown, phase: ChartPhase): void;
}

/** Size of the plot in device pixels, as the browser snapped it. */
export interface DeviceBox {
  width: number;
  height: number;
}

type Host = HTMLElement & { __chart?: EngineChart };

/**
 * One animation frame loop and one ResizeObserver for every chart on the page.
 * Frames are scheduled only while streaming, a simulation, or a dirty chart
 * needs them. `init` is idempotent.
 */
export class RenderEngine {
  charts: EngineChart[] = [];
  streaming = false;
  /** When true, galleries may pin plot boxes to a fixed CSS size. */
  fixed = false;
  speed = 1;
  debug = false;
  /** Upper bound passed to charts that don't set their own `maxDpr`. */
  maxDpr = 3;
  reducedMotion = false;
  /** Movement of all charts on the page. `false` turns it off, whatever the charts ask for. */
  animation = true;
  addInterval = 1400;
  onError: ErrorReporter | null = null;

  private raf = 0;
  private started = false;
  private ro: ResizeObserver | null = null;
  private io: IntersectionObserver | null = null;
  private lastAdd = 0;
  /** Drops every page listener in `stop`. */
  private off: AbortController | null = null;
  private media: MediaQueryList[] = [];
  private onMedia: (() => void) | null = null;
  private reported = new Set<string>();

  init(): void {
    if (this.started) return;
    if (typeof window === "undefined") return;
    this.started = true;
    this.ro = new ResizeObserver((entries) => {
      for (let i = 0; i < entries.length; i++) {
        const inst = (entries[i].target as Host).__chart;
        if (!inst?.alive) continue;
        try {
          const box = entries[i].devicePixelContentBoxSize?.[0];
          inst.resize(box && { width: box.inlineSize, height: box.blockSize });
        } catch (error) {
          this.report(error, inst, "resize");
        }
        // A new size empties the canvas. Waiting for the next frame would show it blank.
        if (inst.dirty && inst.visible) {
          inst.animate?.(performance.now());
          this.paint(inst);
        }
      }
    });
    if (typeof IntersectionObserver === "function") {
      this.io = new IntersectionObserver(
        (entries) => {
          for (let i = 0; i < entries.length; i++) {
            const inst = (entries[i].target as Host).__chart;
            if (!inst?.alive) continue;
            const was = inst.visible;
            inst.visible = entries[i].isIntersecting;
            inst.seen ||= inst.visible;
            if (!was || inst.visible) this.request();
          }
        },
        { rootMargin: "120px" },
      );
    }
    this.off = new AbortController();
    const { signal } = this.off;
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) this.cancel();
        else this.request();
      },
      { signal },
    );
    window.addEventListener("resize", () => this.resizeAll(), { signal });
    // Charts below the fold were never drawn. On paper they would be empty boxes.
    window.addEventListener(
      "beforeprint",
      () => {
        for (const chart of [...this.charts])
          if (chart.alive) {
            chart.settle?.();
            this.paint(chart);
          }
      },
      { signal },
    );
    // Canvas text does not repaint when a web font arrives, and the measured
    // widths belong to the fallback face.
    document.fonts?.addEventListener(
      "loadingdone",
      () => {
        clearTextCache();
        for (const chart of this.charts) chart.dirty = true;
        this.request();
      },
      { signal },
    );
    this.watchMedia();
  }

  /** Follow the motion setting, the color scheme, and a move to a screen of another density. */
  private watchMedia(): void {
    if (typeof window.matchMedia !== "function") return;
    this.unwatchMedia();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.reducedMotion = motion.matches;
    this.media = [
      motion,
      window.matchMedia("(prefers-color-scheme: dark)"),
      window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`),
    ];
    this.onMedia = () => {
      this.watchMedia();
      for (const chart of this.charts) chart.restyle?.();
      this.resizeAll();
    };
    for (const query of this.media) query.addEventListener?.("change", this.onMedia);
  }

  private unwatchMedia(): void {
    for (const query of this.media) if (this.onMedia) query.removeEventListener?.("change", this.onMedia);
    this.media = [];
    this.onMedia = null;
  }

  private resizeAll(): void {
    for (const chart of [...this.charts]) {
      if (!chart.alive) continue;
      try {
        chart.resize();
      } catch (error) {
        this.report(error, chart, "resize");
      }
    }
  }

  register(chart: EngineChart): void {
    if (!chart.wrap) return;
    this.init();
    if (this.charts.includes(chart)) return;
    this.charts.push(chart);
    (chart.wrap as Host).__chart = chart;
    // Without an observer nothing will ever report the chart as seen.
    if (!this.io) chart.seen = true;
    this.observeSize(chart.wrap);
    this.io?.observe(chart.wrap);
    this.request();
  }

  /** Device pixels where the browser reports them. They keep 1px lines sharp at a fractional width. */
  private observeSize(wrap: HTMLElement): void {
    try {
      this.ro?.observe(wrap, { box: "device-pixel-content-box" });
    } catch {
      this.ro?.observe(wrap);
    }
  }

  unregister(chart: EngineChart): void {
    const idx = this.charts.indexOf(chart);
    if (idx >= 0) this.charts.splice(idx, 1);
    if (chart.wrap) {
      const host = chart.wrap as Host;
      if (host.__chart === chart) delete host.__chart;
      this.ro?.unobserve(chart.wrap);
      this.io?.unobserve(chart.wrap);
    }
    if (this.charts.length === 0) this.cancel();
  }

  request(): void {
    if (!this.started) this.init();
    if (this.raf || typeof requestAnimationFrame !== "function") return;
    if (typeof document !== "undefined" && document.hidden) return;
    this.raf = requestAnimationFrame((ts) => this.frame(ts));
  }

  cancel(): void {
    if (this.raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /**
   * Stop the loop and detach observers. Does not destroy charts; call
   * `chart.destroy()` for each instance first.
   */
  stop(): void {
    this.cancel();
    this.ro?.disconnect();
    this.io?.disconnect();
    this.ro = null;
    this.io = null;
    this.off?.abort();
    this.off = null;
    this.unwatchMedia();
    this.started = false;
  }

  forEach(fn: (chart: EngineChart) => void): void {
    for (const chart of this.charts) fn(chart);
  }

  report(error: unknown, chart: EngineChart | null, phase: ChartPhase): void {
    if (chart) chart.reportError(error, phase);
    const message = error instanceof Error ? error.message : String(error);
    const key = `${phase}:${message}`;
    if (this.debug || !this.reported.has(key)) {
      this.reported.add(key);
      if (this.reported.size > 200) this.reported.clear();
      const sink = this.onError;
      if (sink) sink(error, chart, phase);
      else console.error(`[vanilla-charts] ${phase}`, error);
    }
  }

  private paint(chart: EngineChart): void {
    try {
      chart.render();
      chart.dirty = false;
    } catch (error) {
      chart.dirty = false;
      this.report(error, chart, "render");
      try {
        chart.drawError();
      } catch {
        /* a failed error badge must not kill the frame */
      }
    }
  }

  private frame(ts: number): void {
    this.raf = 0;
    let again = false;
    try {
      if (this.streaming && !this.reducedMotion) {
        const hasStreamer = this.charts.some(
          (chart) => chart.alive && chart.visible && chart.streamable !== false,
        );
        if (hasStreamer) {
          if (!this.lastAdd) this.lastAdd = ts;
          const speed = this.speed > 0 ? this.speed : 1;
          const interval = this.addInterval / speed;
          if (ts - this.lastAdd >= interval) {
            this.lastAdd = ts;
            for (const chart of this.charts) {
              if (!chart.alive || chart.streamable === false || !chart.visible) continue;
              try {
                chart.addData();
                chart.updateStats();
                chart.dirty = true;
              } catch (error) {
                this.report(error, chart, "stream");
              }
            }
          }
          again = true;
        }
      }
      // A callback may destroy a chart, so walk a copy.
      for (const chart of [...this.charts]) {
        if (!chart.alive) continue;
        if (chart.visible && typeof chart.tick === "function") {
          try {
            chart.tick(ts);
          } catch (error) {
            this.report(error, chart, "tick");
          }
        }
        if (chart.simActive && chart.visible) again = true;
        if (typeof chart.flushPending === "function") {
          try {
            chart.flushPending();
          } catch (error) {
            this.report(error, chart, "stream");
          }
        }
        if (chart.visible && chart.animate) {
          try {
            if (chart.animate(ts)) again = true;
          } catch (error) {
            this.report(error, chart, "tick");
          }
        }
        if (!chart.dirty || !chart.visible) continue;
        this.paint(chart);
      }
    } catch (error) {
      this.report(error, null, "frame");
    }
    if (again || this.charts.some((chart) => chart.alive && chart.dirty && chart.visible)) {
      this.request();
    }
  }
}

/** The engine that all charts of a page share. Set `Engine.animation`, `Engine.maxDpr`, or `Engine.onError` for all of them. */
export const Engine: RenderEngine = new RenderEngine();
