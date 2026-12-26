import { clamp } from "./math.ts";

/** How a chart can be zoomed. `zoom: true` turns everything on except `wheel`. */
export interface ZoomOptions {
  /**
   * Zoom with the wheel alone. Off by default, because the wheel then no longer scrolls
   * the page over the chart. Ctrl or ⌘ with the wheel, and a pinch, always zoom.
   */
  wheel?: boolean;
  /** What a drag on the plot does: mark the part to zoom into, or move the view. Default "select". */
  drag?: "select" | "pan";
  /** Strip below the plot that shows all rows and the part in view. Default true. */
  overview?: boolean;
  /** Buttons to zoom in, zoom out, and show everything. Default true. */
  buttons?: boolean;
  /** Fewest rows in view. Default 5. */
  minRows?: number;
}

/** Rows in view, by index. Both ends are included. */
export interface ZoomView {
  from: number;
  to: number;
}

/** What the zoom needs from its chart. */
export interface ZoomHost {
  readonly card: HTMLElement;
  readonly wrap: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  /** Width of all rows: `count - 1` for points on a line, `count` for bars. */
  extent(): number;
  /** Plot area in canvas pixels. */
  area(): { x: number; y: number; w: number; h: number };
  /** Canvas x of a pointer position. */
  toX(clientX: number): number;
  /** The view moves. `byHand` is false when code asked for it. */
  moved(byHand: boolean): void;
  /** A gesture began or ended. The pointer marks nothing during one. */
  busy(on: boolean): void;
}

/** Share of the way to the target that is left after one time constant is 1/e. */
const PULL = 6;
const STEP = 2;

/**
 * The part of the rows in view, and every way to change it. `from` and `to` run from 0 to
 * `extent()` and need not be whole numbers.
 */
export class Zoom {
  /** On the canvas now. */
  now: { from: number; to: number };
  /** Where the movement ends. */
  aim: { from: number; to: number };
  /** Overview strip, if the chart has one. */
  strip: HTMLCanvasElement | null = null;
  private host: ZoomHost;
  private options: ZoomOptions;
  private off = new AbortController();
  private bar: HTMLElement | null = null;
  private thumb: HTMLElement | null = null;
  private mark: HTMLElement;
  private out: HTMLButtonElement | null = null;
  private reset: HTMLButtonElement | null = null;
  private pointers = new Map<number, number>();
  private drag: { x: number; mode: "select" | "pan"; from: number; to: number; on: boolean } | null = null;
  private pinch: { gap: number; at: number; from: number; to: number } | null = null;

  constructor(host: ZoomHost, options: ZoomOptions) {
    this.host = host;
    this.options = options;
    const extent = host.extent();
    this.now = { from: 0, to: extent };
    this.aim = { from: 0, to: extent };
    this.mark = part("cc-zoom-mark");
    this.mark.hidden = true;
    host.wrap.append(this.mark);
    this.build();
    this.listen();
    this.layout();
  }

  /** True while only some of the rows are in view or on their way. */
  get active(): boolean {
    const extent = this.host.extent();
    return this.now.from > 0 || this.now.to < extent || this.aim.from > 0 || this.aim.to < extent;
  }

  /** Move to a range. The movement takes the time that the next steps give it. */
  go(from: number, to: number, byHand = false): void {
    const extent = this.host.extent();
    const span = clamp(to - from, Math.min(this.least(), extent), extent);
    const middle = (from + to) / 2;
    const start = clamp(to - from === span ? from : middle - span / 2, 0, extent - span);
    if (start === this.aim.from && start + span === this.aim.to) return;
    this.aim = { from: start, to: start + span };
    this.layout();
    this.host.moved(byHand);
  }

  all(byHand = false): void {
    this.go(0, this.host.extent(), byHand);
  }

  /** Zoom by `factor` around the place at share `at` of the view. Below 1 zooms in. */
  by(factor: number, at = 0.5): void {
    const { from, to } = this.aim;
    const span = clamp((to - from) * factor, Math.min(this.least(), this.host.extent()), this.host.extent());
    const pin = from + (to - from) * at;
    this.go(pin - span * at, pin + span * (1 - at), true);
  }

  /** Move the view by a share of its width. */
  pan(share: number): void {
    const { from, to } = this.aim;
    const extent = this.host.extent();
    const by = clamp((to - from) * share, -from, extent - to);
    this.go(from + by, to + by, true);
  }

  /** The rows changed. `keep` leaves the view where it is, `follow` keeps it at the last row. `dropped` rows left at the start. */
  refit(was: number, keep: boolean, follow: boolean, dropped = 0): void {
    const extent = this.host.extent();
    const { from, to } = this.aim;
    const full = from <= 0 && to >= was;
    if (!keep || full || !(was > 0)) this.aim = { from: 0, to: extent };
    else {
      const span = Math.min(to - from, extent);
      const end = follow && to >= was ? extent : clamp(to - dropped, span, extent);
      const start = clamp(end - span, 0, extent - span);
      this.aim = { from: start, to: start + span };
    }
    this.now = { ...this.aim };
    this.layout();
  }

  /** One step of the movement. `duration` 0 jumps to the end. True while there is more to come. */
  step(dt: number, duration: number): boolean {
    const { now, aim } = this;
    if (now.from === aim.from && now.to === aim.to) return false;
    const left = duration > 0 ? Math.exp((-dt * PULL) / duration) : 0;
    now.from = aim.from + (now.from - aim.from) * left;
    now.to = aim.to + (now.to - aim.to) * left;
    const near = (aim.to - aim.from) * 5e-4;
    if (Math.abs(now.from - aim.from) < near && Math.abs(now.to - aim.to) < near) this.now = { ...aim };
    return true;
  }

  /** Keys that move the view. True when the key was one of them. */
  key(e: KeyboardEvent): boolean {
    if (e.altKey || e.ctrlKey || e.metaKey) return false;
    if (e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      if (!this.active) return false;
      this.pan(e.key === "ArrowLeft" ? -0.25 : 0.25);
    } else if (e.key === "+" || e.key === "=") this.by(1 / STEP);
    else if (e.key === "-" || e.key === "_") this.by(STEP);
    else if (e.key === "0") this.all(true);
    else return false;
    e.preventDefault();
    return true;
  }

  destroy(): void {
    this.off.abort();
    this.mark.remove();
    this.bar?.remove();
    this.strip = null;
  }

  private least(): number {
    return Math.max(1, this.options.minRows ?? 5);
  }

  private build(): void {
    const { overview = true, buttons = true } = this.options;
    if (!overview && !buttons) return;
    const bar = part("cc-zoom");
    if (overview) {
      const track = part("cc-zoom-track");
      // The same moves work from the keyboard while the plot has focus.
      track.setAttribute("aria-hidden", "true");
      this.strip = document.createElement("canvas");
      this.strip.className = "cc-zoom-strip";
      this.thumb = part("cc-zoom-thumb");
      track.append(this.strip, this.thumb);
      bar.append(track);
      this.slide(track);
    }
    if (buttons) {
      const group = part("cc-zoom-buttons");
      this.out = this.button("−", "Zoom out", () => this.by(STEP));
      const zoomIn = this.button("+", "Zoom in", () => this.by(1 / STEP));
      this.reset = this.button("Reset", "Show all rows", () => this.all(true));
      group.append(this.out, zoomIn, this.reset);
      bar.append(group);
    }
    this.host.wrap.after(bar);
    this.bar = bar;
  }

  private button(text: string, label: string, act: () => void): HTMLButtonElement {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "cc-zoom-button";
    el.textContent = text;
    el.setAttribute("aria-label", label);
    el.addEventListener("click", act, { signal: this.off.signal });
    return el;
  }

  /** Put the DOM parts where the target view is. */
  private layout(): void {
    const extent = this.host.extent() || 1;
    const { from, to } = this.aim;
    const whole = from <= 0 && to >= extent;
    if (this.thumb) {
      this.thumb.style.left = `${(from / extent) * 100}%`;
      this.thumb.style.width = `${((to - from) / extent) * 100}%`;
      this.thumb.toggleAttribute("data-all", whole);
    }
    if (this.out) this.out.disabled = whole;
    if (this.reset) this.reset.disabled = whole;
    // One finger scrolls the page up and down. Sideways it moves a zoomed chart.
    this.host.canvas.style.touchAction = whole ? "pan-x pan-y" : "pan-y";
  }

  private share(clientX: number): number {
    const { x, w } = this.host.area();
    return w > 0 ? clamp((this.host.toX(clientX) - x) / w, 0, 1) : 0.5;
  }

  private listen(): void {
    const { canvas } = this.host;
    const { signal } = this.off;
    canvas.addEventListener("wheel", (e) => this.wheel(e), { signal, passive: false });
    canvas.addEventListener("dblclick", () => this.all(true), { signal });
    canvas.addEventListener("pointerdown", (e) => this.down(e), { signal });
    canvas.addEventListener("pointermove", (e) => this.move(e), { signal });
    canvas.addEventListener("pointerup", (e) => this.up(e, true), { signal });
    canvas.addEventListener("pointercancel", (e) => this.up(e, false), { signal });
  }

  private wheel(e: WheelEvent): void {
    // Lines and pages instead of pixels, in browsers that report those.
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const dx = (e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX) * unit;
    const dy = e.deltaY * unit;
    if (e.ctrlKey || e.metaKey || (this.options.wheel && !e.shiftKey && Math.abs(dy) >= Math.abs(dx))) {
      e.preventDefault();
      // A pinch on a trackpad sends small steps, a mouse wheel large ones.
      const rate = e.ctrlKey && Math.abs(dy) < 50 ? 0.01 : 0.0025;
      this.by(Math.exp(clamp(dy, -240, 240) * rate), this.share(e.clientX));
      return;
    }
    if (!this.active || Math.abs(dx) <= Math.abs(dy) * (e.shiftKey ? 0 : 1)) return;
    e.preventDefault();
    this.pan(dx / Math.max(1, this.host.area().w));
  }

  private down(e: PointerEvent): void {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    this.pointers.set(e.pointerId, e.clientX);
    const x = this.host.toX(e.clientX);
    if (this.pointers.size === 2) {
      this.cancel();
      const [a, b] = [...this.pointers.values()];
      const middle = this.share((a + b) / 2);
      const { from, to } = this.aim;
      this.pinch = { gap: Math.max(8, Math.abs(a - b)), at: from + (to - from) * middle, from, to };
      this.host.busy(true);
      return;
    }
    if (this.pointers.size > 2) return;
    const pan = e.pointerType === "touch" || e.shiftKey || this.options.drag === "pan";
    if (pan && !this.active) return;
    this.drag = { x, mode: pan ? "pan" : "select", ...this.aim, on: false };
  }

  private move(e: PointerEvent): void {
    if (!this.pointers.has(e.pointerId)) return;
    if (e.pointerType === "mouse" && e.buttons === 0) return this.up(e, false);
    this.pointers.set(e.pointerId, e.clientX);
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const { gap, at, from, to } = this.pinch;
      const span = ((to - from) * gap) / Math.max(8, Math.abs(a - b));
      const place = this.share((a + b) / 2);
      this.go(at - span * place, at + span * (1 - place), true);
      this.now = { ...this.aim };
      return;
    }
    const { drag } = this;
    if (!drag) return;
    const x = this.host.toX(e.clientX);
    if (!drag.on) {
      // A click with a shaky hand is not a drag.
      if (Math.abs(x - drag.x) < 4) return;
      drag.on = true;
      this.host.canvas.setPointerCapture?.(e.pointerId);
      this.host.canvas.toggleAttribute("data-panning", drag.mode === "pan");
      this.host.busy(true);
    }
    const { x: left, y, w, h } = this.host.area();
    if (drag.mode === "pan") {
      const extent = this.host.extent();
      const by = clamp(((drag.x - x) / w) * (drag.to - drag.from), -drag.from, extent - drag.to);
      this.go(drag.from + by, drag.to + by, true);
      // The rows stay under the hand.
      this.now = { ...this.aim };
      return;
    }
    const a = clamp(Math.min(drag.x, x), left, left + w);
    const b = clamp(Math.max(drag.x, x), left, left + w);
    const { canvas } = this.host;
    this.mark.hidden = false;
    this.mark.style.left = `${canvas.offsetLeft + a}px`;
    this.mark.style.top = `${canvas.offsetTop + y}px`;
    this.mark.style.width = `${b - a}px`;
    this.mark.style.height = `${h}px`;
  }

  private up(e: PointerEvent, done: boolean): void {
    this.pointers.delete(e.pointerId);
    if (this.pinch) {
      this.pinch = null;
      this.host.busy(false);
      return;
    }
    const { drag } = this;
    if (drag?.on && drag.mode === "select" && done) {
      const { x: left, w } = this.host.area();
      const { from, to } = this.aim;
      const at = (x: number) => from + clamp((x - left) / w, 0, 1) * (to - from);
      const x = this.host.toX(e.clientX);
      this.go(at(Math.min(drag.x, x)), at(Math.max(drag.x, x)), true);
    }
    this.cancel();
  }

  private cancel(): void {
    const was = this.drag?.on;
    this.drag = null;
    this.mark.hidden = true;
    this.host.canvas.removeAttribute("data-panning");
    if (was) this.host.busy(false);
  }

  /** Drag the thumb, pull one of its ends, or press beside it to move there. */
  private slide(track: HTMLElement): void {
    const { signal } = this.off;
    let grip: { mode: "from" | "to" | "move"; at: number; from: number; to: number } | null = null;
    const place = (e: PointerEvent) => {
      const box = track.getBoundingClientRect();
      return clamp((e.clientX - box.left) / (box.width || 1), 0, 1) * this.host.extent();
    };
    track.addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        const box = track.getBoundingClientRect();
        const extent = this.host.extent();
        const px = extent / (box.width || 1);
        const at = place(e);
        let { from, to } = this.aim;
        const reach = Math.min(10 * px, Math.max(6 * px, (to - from) / 3));
        const start = Math.abs(at - from);
        const end = Math.abs(at - to);
        let mode: "from" | "to" | "move" = "move";
        if (Math.min(start, end) <= reach) mode = start < end || (start === end && at > from) ? "from" : "to";
        else if (at < from || at > to || !this.active) {
          const span = this.active ? to - from : extent / 5;
          from = clamp(at - span / 2, 0, extent - span);
          to = from + span;
          this.go(from, to, true);
        }
        grip = { mode, at, from, to };
        track.setPointerCapture?.(e.pointerId);
        e.preventDefault();
      },
      { signal },
    );
    track.addEventListener(
      "pointermove",
      (e) => {
        if (!grip) return;
        const extent = this.host.extent();
        const least = Math.min(this.least(), extent);
        const by = place(e) - grip.at;
        if (grip.mode === "from") this.go(clamp(grip.from + by, 0, grip.to - least), grip.to, true);
        else if (grip.mode === "to") this.go(grip.from, clamp(grip.to + by, grip.from + least, extent), true);
        else {
          const move = clamp(by, -grip.from, extent - grip.to);
          this.go(grip.from + move, grip.to + move, true);
        }
      },
      { signal },
    );
    const drop = () => (grip = null);
    track.addEventListener("pointerup", drop, { signal });
    track.addEventListener("pointercancel", drop, { signal });
    track.addEventListener("dblclick", () => this.all(true), { signal });
  }
}

function part(name: string): HTMLElement {
  const el = document.createElement("div");
  el.className = name;
  return el;
}
