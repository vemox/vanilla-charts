import { type ChartBase, type ChartOptions, Engine, type RegistryEntry } from "@vemox/vanilla-charts";
import { currentTheme } from "./theme.js";

export function mountChart(entry: RegistryEntry, host: HTMLElement, more: ChartOptions = {}): ChartBase {
  return new entry.Ctor(host, { theme: currentTheme(), sample: true, ...more }) as unknown as ChartBase;
}

/** New sample rows in the same chart. */
export function shuffle(chart: ChartBase): void {
  chart.sample();
}

const KEY = "vanilla-charts-motion";

/** The button in the page header. Off means off for every chart on the page. */
export function mountMotion(button: HTMLButtonElement): void {
  const set = (on: boolean) => {
    Engine.animation = on;
    button.setAttribute("aria-pressed", String(on));
    for (const chart of Engine.charts) chart.restyle?.();
  };
  let kept: string | null = null;
  try {
    kept = localStorage.getItem(KEY);
  } catch {
    /* storage can be blocked */
  }
  set(kept !== "off");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    button.disabled = true;
    button.title = "Off because your system asks for reduced motion";
    button.setAttribute("aria-pressed", "false");
  }
  button.addEventListener("click", () => {
    set(!Engine.animation);
    try {
      localStorage.setItem(KEY, Engine.animation ? "on" : "off");
    } catch {
      /* the choice then lasts for this visit */
    }
  });
}
