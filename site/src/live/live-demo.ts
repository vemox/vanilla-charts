import type { Clean } from "../../docs-kit/docs.js";

class LiveDemo extends HTMLElement {
  start: ((host: HTMLElement) => Clean) | null = null;
  private stop: Clean | null = null;

  connectedCallback(): void {
    this.stop = this.start?.(this) ?? null;
  }

  disconnectedCallback(): void {
    this.stop?.();
    this.stop = null;
    this.replaceChildren();
  }
}
customElements.define("live-demo", LiveDemo);

export function liveDemo(start: (host: HTMLElement) => Clean): HTMLElement {
  const demo = document.createElement("live-demo") as LiveDemo;
  demo.start = start;
  return demo;
}
