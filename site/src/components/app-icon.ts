/**
 * `<app-icon name="search">`. Decorative by default: the control that holds it
 * carries the label. Drawn on a 16px grid with a 1.25px stroke in `currentColor`.
 * A page that already defines `app-icon` keeps its own element.
 */
const PATHS: Record<string, string> = {
  search: "M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM10.5 10.5 14 14",
  sun: "M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1",
  moon: "M13.5 9.6A6 6 0 0 1 6.4 2.5a6 6 0 1 0 7.1 7.1Z",
  play: "M4.5 2.5v11l9-5.5Z",
  motion: "M1.5 8h2.5l2-5 4 10 2-5h2.5",
  pause: "M5 2.5v11M11 2.5v11",
  shuffle: "M1.5 4.5H4l6 7h4M1.5 11.5H4L5.6 9.6M8.4 6.4 10 4.5h4M12 2.5l2 2-2 2M12 9.5l2 2-2 2",
  copy: "M5.5 5.5h8v8h-8ZM10.5 5.5v-3h-8v8h3",
  check: "M2.5 8.5 6 12l7.5-8",
  close: "M3.5 3.5l9 9M12.5 3.5l-9 9",
  left: "M13.5 8h-11M6.5 4l-4 4 4 4",
  right: "M2.5 8h11M9.5 4l4 4-4 4",
  open: "M9.5 2.5h4v4M13.5 2.5l-5 5M6.5 3.5h-4v10h10v-4",
};

class AppIcon extends HTMLElement {
  static observedAttributes = ["name"];

  connectedCallback(): void {
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-hidden", "true");
    this.draw();
  }

  attributeChangedCallback(): void {
    this.draw();
  }

  private draw(): void {
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.25");
    svg.setAttribute("stroke-linecap", "square");
    svg.style.display = "block";
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", PATHS[this.getAttribute("name") ?? ""] ?? "");
    svg.append(path);
    root.replaceChildren(svg);
  }
}

if (!customElements.get("app-icon")) customElements.define("app-icon", AppIcon);
