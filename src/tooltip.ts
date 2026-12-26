import { colorOf } from "./color.ts";
import { isSafeColor } from "./math.ts";
import type { TooltipRow } from "./types.ts";

const HOST_CLASS = "cc-tooltip";

/** Rows in the tooltip now. */
let shown = "";

/** Background, text, border, radius, and title color of the tooltip. */
export interface TooltipStyle {
  background?: string;
  color?: string;
  border?: string;
  radius?: string;
  title?: string;
  /** Values for the `--charts-tooltip-*` variables of the stylesheet. An empty value removes one. */
  vars?: Readonly<Record<string, string>>;
  /** Appear and vanish at once. */
  still?: boolean;
}

/** The tooltip that all charts of a page share. */
export interface SharedTooltip {
  el: HTMLDivElement | null;
  titleEl: HTMLDivElement | null;
  bodyEl: HTMLDivElement | null;
  init(): void;
  ensure(): HTMLDivElement | null;
  /** Show at a viewport position. */
  show(
    cx: number,
    cy: number,
    title: string,
    rows: readonly TooltipRow[],
    theme?: "dark" | "light",
    tokens?: TooltipStyle,
  ): void;
  hide(): void;
  destroy(): void;
}

/**
 * One shared tooltip node, created by the library (pages do not need to ship
 * markup). Text is assigned with `textContent`. Colors must pass an allowlist.
 */
export const Tooltip: SharedTooltip = {
  el: null,
  titleEl: null,
  bodyEl: null,

  init(): void {
    this.ensure();
  },

  ensure(): HTMLDivElement | null {
    if (typeof document === "undefined") return null;
    if (this.el && this.el.isConnected) return this.el;
    const el = document.createElement("div");
    el.className = HOST_CLASS;
    el.setAttribute("role", "tooltip");
    // A popover is drawn above an open <dialog>. Body content is not.
    if ("popover" in el) el.popover = "manual";
    const title = document.createElement("div");
    title.className = "cc-tt-title";
    const body = document.createElement("div");
    body.className = "cc-tt-body";
    el.append(title, body);
    document.body.appendChild(el);
    this.el = el;
    this.titleEl = title;
    this.bodyEl = body;
    return el;
  },

  show(
    cx: number,
    cy: number,
    title: string,
    rows: readonly TooltipRow[],
    theme?: "dark" | "light",
    tokens?: TooltipStyle,
  ): void {
    const el = this.ensure();
    if (!el || !this.titleEl || !this.bodyEl) return;
    el.dataset.theme = theme === "light" ? "light" : "dark";
    el.style.background = tokens?.background && isSafeColor(tokens.background) ? tokens.background : "";
    el.style.color = tokens?.color && isSafeColor(tokens.color) ? tokens.color : "";
    el.style.borderColor = tokens?.border && isSafeColor(tokens.border) ? tokens.border : "";
    el.style.borderRadius = tokens?.radius || "";
    // A custom surface needs a title that belongs to it, not the stock cyan.
    const heading = tokens?.title || (tokens?.background ? tokens.color : "");
    this.titleEl.style.color = heading && isSafeColor(heading) ? heading : "";
    for (const [name, value] of Object.entries(tokens?.vars ?? {})) {
      if (value) el.style.setProperty(name, value);
      else el.style.removeProperty(name);
    }
    el.toggleAttribute("data-still", tokens?.still === true);
    if (this.titleEl.textContent !== title) this.titleEl.textContent = title;
    // The pointer moves far more often than the text changes.
    const text = JSON.stringify(rows);
    const changed = text !== shown || this.bodyEl.children.length !== rows.length;
    shown = text;
    if (changed) this.bodyEl.replaceChildren();
    for (let i = 0; changed && i < rows.length; i++) {
      const row = rows[i];
      const line = document.createElement("div");
      line.className = "cc-tt-row";
      const color = colorOf(row?.color);
      if (color) {
        const dot = document.createElement("span");
        dot.className = "cc-tt-dot";
        dot.style.background = color;
        line.appendChild(dot);
      }
      const text = document.createElement("span");
      text.textContent = String(row?.label ?? "");
      line.appendChild(text);
      this.bodyEl.appendChild(line);
    }
    if (!el.classList.contains("cc-show") && el.popover) {
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    }
    el.classList.add("cc-show");
    const rect = el.getBoundingClientRect();
    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x = cx + 14;
    let y = cy + 16;
    if (x + rect.width + pad > vw) x = cx - rect.width - 14;
    if (x < pad) x = pad;
    if (y + rect.height + pad > vh) y = cy - rect.height - 12;
    if (y < pad) y = pad;
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
  },

  hide(): void {
    this.el?.classList.remove("cc-show");
  },

  destroy(): void {
    this.el?.remove();
    this.el = null;
    this.titleEl = null;
    this.bodyEl = null;
  },
};
