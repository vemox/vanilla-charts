import { Engine, type ChartBase, type ThemeName } from "@vemox/vanilla-charts";
import { find } from "./dom.js";

const KEY = "vanilla-charts-theme";

export function currentTheme(): ThemeName {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function apply(theme: ThemeName): void {
  document.documentElement.dataset.theme = theme;
  Engine.forEach((chart) => (chart as ChartBase).setTheme(theme));
  const ground = getComputedStyle(document.documentElement).getPropertyValue("--color-ground").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", ground);
  const button = find<HTMLButtonElement>("[data-theme-toggle]");
  button.setAttribute("aria-label", theme === "dark" ? "Use the light theme" : "Use the dark theme");
  button.querySelector("app-icon")?.setAttribute("name", theme === "dark" ? "sun" : "moon");
}

/** A stored choice wins. Without one the page follows the system. */
export function mountTheme(): void {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    /* storage can be blocked; the system setting still applies */
  }
  const system = matchMedia("(prefers-color-scheme: light)");
  apply(stored === "light" || stored === "dark" ? stored : system.matches ? "light" : "dark");
  system.addEventListener("change", (event) => {
    if (!stored) apply(event.matches ? "light" : "dark");
  });
  find("[data-theme-toggle]").addEventListener("click", () => {
    stored = currentTheme() === "dark" ? "light" : "dark";
    apply(stored as ThemeName);
    try {
      localStorage.setItem(KEY, stored);
    } catch {
      /* the choice lasts for this visit */
    }
  });
}
