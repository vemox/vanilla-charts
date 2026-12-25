import { h, icon } from "../lib/dom.js";
import { hex, parse, type Rgba } from "./color.js";

interface Hsv {
  h: number;
  s: number;
  v: number;
  a: number;
}

function toHsv({ r, g, b, a }: Rgba, before?: Hsv): Hsv {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const d = max - Math.min(x, y, z);
  const turn = d === 0 ? 0 : max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  // Gray has no hue, and black no saturation. Keep the last ones, so the knobs do not jump.
  return { h: d === 0 ? (before?.h ?? 0) : turn * 60, s: max === 0 ? (before?.s ?? 0) : d / max, v: max, a };
}

function toRgba({ h: hue, s, v, a }: Hsv): Rgba {
  const f = (n: number) => {
    const k = (n + hue / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return { r: f(5), g: f(3), b: f(1), a };
}

export interface PickRequest {
  title: string;
  value: string;
  /** Color on screen while no value is set. */
  shown: string;
  /** Colors already in use. */
  swatches: readonly string[];
  change(value: string): void;
  /** Set for a series: trade places with a neighbor. */
  move?: { left?: () => void; right?: () => void };
}

const EYE = "EyeDropper" in window;

/** One color panel for the whole page: field, hue, opacity, any CSS color as text, screen dropper. */
export class Picker {
  private el: HTMLElement;
  private title = h("p", { class: "picker__title" });
  private area = h("div", { class: "picker__area", tabindex: "0", role: "slider", "aria-label": "Saturation and brightness" });
  private knob = h("span", { class: "picker__knob" });
  private hue = h("input", { class: "slider picker__hue", type: "range", min: "0", max: "360", step: "1", "aria-label": "Hue" });
  private alpha = h("input", { class: "slider picker__alpha", type: "range", min: "0", max: "100", step: "1", "aria-label": "Opacity" });
  private text = h("input", { class: "input picker__text", type: "text", "aria-label": "Any CSS color", spellcheck: "false", autocomplete: "off" });
  private used = h("div", { class: "picker__used", role: "group", "aria-label": "Colors in use" });
  private moves = h("div", { class: "picker__moves" });
  private at: Hsv = { h: 0, s: 0, v: 0, a: 1 };
  private request: PickRequest | null = null;
  private anchor: HTMLElement | null = null;

  constructor() {
    this.area.append(this.knob);
    const dropper = h("button", { class: "btn", "data-shape": "icon", type: "button", "aria-label": "Pick a color from the screen", title: "Pick a color from the screen" }, icon("dropper"));
    dropper.addEventListener("click", () => void this.drop());
    const reset = h("button", { class: "btn", type: "button", onclick: () => this.give("") }, "Use the default");
    const done = h("button", { class: "btn", "data-variant": "solid", type: "button", onclick: () => this.el.hidePopover() }, "Done");
    this.el = h(
      "div",
      { class: "picker", popover: "auto", role: "dialog", "aria-label": "Color" },
      h("div", { class: "picker__head" }, this.title, this.moves),
      this.area,
      this.hue,
      this.alpha,
      h("div", { class: "picker__row" }, this.text, EYE && dropper),
      this.used,
      h("div", { class: "picker__row picker__foot" }, reset, done),
    );
    document.body.append(this.el);
    this.el.addEventListener("toggle", (event) => {
      const open = (event as ToggleEvent).newState === "open";
      this.anchor?.setAttribute("aria-expanded", String(open));
      if (open) return;
      this.request = null;
      if (this.el.contains(document.activeElement) || document.activeElement === document.body) this.anchor?.focus();
    });
    this.hue.addEventListener("input", () => this.move({ h: Number(this.hue.value) }));
    this.alpha.addEventListener("input", () => this.move({ a: Number(this.alpha.value) / 100 }));
    this.text.addEventListener("input", () => {
      const value = this.text.value.trim();
      const ok = value !== "" && CSS.supports("color", value) && !/[;{}<>]/.test(value);
      this.text.toggleAttribute("aria-invalid", !ok && value !== "");
      if (ok) this.give(value, true);
    });
    this.text.addEventListener("keydown", (event) => {
      if (event.key === "Enter") this.el.hidePopover();
    });
    this.drag();
    addEventListener("resize", () => this.place());
    addEventListener("scroll", () => this.place(), { capture: true, passive: true });
  }

  open(anchor: HTMLElement, request: PickRequest): void {
    const again = this.anchor === anchor && this.el.matches(":popover-open");
    this.anchor = anchor;
    this.request = request;
    this.title.textContent = request.title;
    this.text.value = request.value;
    this.text.placeholder = request.shown;
    this.text.removeAttribute("aria-invalid");
    this.at = toHsv(parse(request.value || request.shown) ?? { r: 128, g: 128, b: 128, a: 1 }, this.at);
    this.moves.replaceChildren(
      ...(["left", "right"] as const).flatMap((side) => {
        const run = request.move?.[side];
        if (!request.move) return [];
        const label = side === "left" ? "Move to the front" : "Move to the back";
        return [h("button", { class: "btn", "data-shape": "small", type: "button", "aria-label": label, title: label, disabled: !run, onclick: run }, icon(side))];
      }),
    );
    this.used.replaceChildren(
      ...[...new Set(request.swatches)].slice(0, 16).map((color) => {
        const chip = h("button", { class: "picker__chip", type: "button", "aria-label": color, title: color, onclick: () => this.give(color) });
        chip.style.setProperty("--chip", color);
        return chip;
      }),
    );
    if (!again) this.el.showPopover();
    this.paint();
    this.place();
  }

  /** Beside the control when there is room, else below or above it. Always inside the window. */
  private place(): void {
    if (!this.anchor || !this.el.matches(":popover-open")) return;
    const from = this.anchor.getBoundingClientRect();
    const own = this.el.getBoundingClientRect();
    // Next to the whole panel, so the other settings stay in sight.
    const right = (this.anchor.closest(".panel")?.getBoundingClientRect().right ?? from.right) + 12;
    const beside = right + own.width + 8 <= innerWidth && innerWidth >= 1024;
    const x = beside ? right : Math.min(Math.max(8, from.left), innerWidth - own.width - 8);
    const below = beside ? from.top - 24 : from.bottom + 8;
    const y = !beside && below + own.height > innerHeight - 8 && from.top - own.height - 8 > 8 ? from.top - own.height - 8 : below;
    this.el.style.left = `${Math.round(x)}px`;
    this.el.style.top = `${Math.round(Math.max(8, Math.min(y, innerHeight - own.height - 8)))}px`;
  }

  private move(change: Partial<Hsv>): void {
    this.at = { ...this.at, ...change };
    const value = hex(toRgba(this.at));
    this.text.value = value;
    this.text.removeAttribute("aria-invalid");
    this.request?.change(value);
    this.paint();
  }

  private give(value: string, typed = false): void {
    if (!typed) this.text.value = value;
    this.text.removeAttribute("aria-invalid");
    this.request?.change(value);
    const color = parse(value || this.request?.shown || "");
    if (color) this.at = toHsv(color, this.at);
    this.paint();
  }

  private paint(): void {
    const { h: hue, s, v, a } = this.at;
    this.el.style.setProperty("--hue", String(hue));
    this.el.style.setProperty("--solid", hex(toRgba({ ...this.at, a: 1 })));
    this.knob.style.left = `${s * 100}%`;
    this.knob.style.top = `${(1 - v) * 100}%`;
    this.hue.value = String(Math.round(hue));
    this.alpha.value = String(Math.round(a * 100));
    this.area.setAttribute("aria-valuetext", `Saturation ${Math.round(s * 100)}%, brightness ${Math.round(v * 100)}%`);
    this.area.setAttribute("aria-valuenow", String(Math.round(s * 100)));
  }

  private drag(): void {
    const at = (event: PointerEvent) => {
      const box = this.area.getBoundingClientRect();
      const share = (v: number) => Math.min(1, Math.max(0, v));
      this.move({ s: share((event.clientX - box.left) / box.width), v: 1 - share((event.clientY - box.top) / box.height) });
    };
    this.area.addEventListener("pointerdown", (event) => {
      this.area.setPointerCapture(event.pointerId);
      at(event);
    });
    this.area.addEventListener("pointermove", (event) => {
      if (this.area.hasPointerCapture(event.pointerId)) at(event);
    });
    this.area.addEventListener("keydown", (event) => {
      const step = event.shiftKey ? 0.1 : 0.01;
      const [x, y] = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[event.key] ?? [0, 0];
      if (x === 0 && y === 0) return;
      event.preventDefault();
      const hold = (v: number) => Math.min(1, Math.max(0, v));
      this.move({ s: hold(this.at.s + x * step), v: hold(this.at.v + y * step) });
    });
  }

  private async drop(): Promise<void> {
    const Dropper = (window as unknown as { EyeDropper: new () => { open(): Promise<{ sRGBHex: string }> } }).EyeDropper;
    const { request, anchor } = this;
    try {
      const { sRGBHex } = await new Dropper().open();
      // The panel closes when the pointer leaves it. Open it again with the new color.
      request?.change(sRGBHex);
      if (request && anchor) this.open(anchor, { ...request, value: sRGBHex });
    } catch {
      /* Escape */
    }
  }
}
