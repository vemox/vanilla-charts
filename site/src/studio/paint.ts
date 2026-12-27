import { repaint } from "../live-charts.ts";
import { setPlugin } from "../../docs-kit/plugin.js";
import { onTheme, theme } from "../../docs-kit/theme.js";
import { decode } from "../../docs-kit/studio/codec.js";
import { DEFAULTS, derive } from "../../docs-kit/studio/model.js";
import { chartValues, validSetting } from "./part.ts";
import { plugin } from "./plugin.ts";
import type { BuiltTheme, ThemeState, Values } from "./types.ts";

interface Derived {
  state: ThemeState;
  built: BuiltTheme;
}

const lines = (values: Values) =>
  Object.entries(values)
    .filter(([name, value]) => validSetting(name, value))
    .map(([name, value]) => `--charts-${name}:${value};`)
    .join("");

export function startCharts(): void {
  setPlugin(plugin);
  if (location.hash === "#/studio-preview") return;
  const style = document.createElement("style");
  document.head.append(style);
  const paint = (current: typeof theme, derived: Derived | null) => {
    const now: Derived = derived ?? derive(decode(current.code) ?? DEFAULTS);
    const values = chartValues(now.state, now.built);
    style.textContent = `:root:root,[data-theme][data-theme]{${lines(values.all)}}:root:not([data-theme="dark"]),[data-theme="light"][data-theme]{${lines(values.light)}}:root[data-theme="dark"],[data-theme="dark"][data-theme]{${lines(values.dark)}}`;
    repaint(current.scheme);
  };
  paint(theme, null);
  onTheme(paint);
  document.fonts?.ready.then(() => repaint(theme.scheme));
}
