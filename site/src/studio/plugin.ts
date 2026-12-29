import { liveCharts, repaint } from "../live-charts.ts";
import { contrast } from "../../docs-kit/studio/colour.js";
import { sanitize, slugOf } from "../../docs-kit/studio/model.js";
import { setScheme } from "../../docs-kit/theme.js";
import { BY_NAME } from "./settings.ts";
import { drawn } from "./canvas-lens.ts";
import { toCss, toJson, toSetup } from "./export.ts";
import { checks, panels, TABS } from "./panels.ts";
import { ADAPTER } from "./palette.ts";
import {
  auditPart,
  cardOf,
  chartValues,
  repairPart,
  repairsOf,
  sanitizePart,
  seriesOf,
  surprisePart,
  validSetting,
  variables,
  withPart,
  withSetting,
} from "./part.ts";
import { makeScene, SCENES } from "./scenes.ts";
import type { Plugin } from "../../docs-kit/plugin.js";
import type { Scheme, Scope, ThemeState } from "./types.ts";

interface OldStyle {
  name?: string;
  all?: unknown;
  light?: unknown;
  dark?: unknown;
}

const SCHEMES: Scheme[] = ["light", "dark"];
const SCOPES: Scope[] = ["all", ...SCHEMES];

const read = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const short = (name: string) => (name.startsWith("--charts-") ? name.slice(9) : "");
const fromStyle = ({ name, all, light, dark }: OldStyle = {}) => withPart(sanitize({ name }), sanitizePart({ all, light, dark }));

export const plugin: Plugin = {
  id: "charts",
  engine: { sanitize: sanitizePart, audit: auditPart, repair: repairPart, repairs: repairsOf, surprise: surprisePart },
  tabs: TABS,
  panels,
  checks,
  scenes: SCENES,
  preview: {
    make: makeScene,
    clear() {
      for (const chart of liveCharts()) chart.destroy();
    },
    paint: repaint,
    partAt: (target) => (target instanceof Element ? target.closest(".cc-chart") : null),
    nameOf: (el) => el.querySelector("h3")?.textContent ?? "Chart",
    tokensOf: () => ({ tokens: Object.values(ADAPTER), tab: "data" }),
  },
  variables,
  validVariable: (name, value) => validSetting(short(name), value),
  changes(state, built) {
    const values = chartValues(state, built);
    return new Set(SCOPES.flatMap((scope) => Object.keys(values[scope]))).size;
  },
  rows(state, built) {
    const values = chartValues(state, built);
    const [light, dark] = SCHEMES.map((scheme) => seriesOf(values, scheme));
    const weakest = (colours: string[], scheme: Scheme) =>
      Math.min(...colours.map((colour) => contrast(colour, cardOf(values, built, scheme)) ?? 21));
    return [{ label: "Chart series 1 to 8", light, dark, contrast: Math.min(weakest(light, "light"), weakest(dark, "dark")) }];
  },
  old: {
    decode: (value) => (Array.isArray(value) ? fromStyle({ name: value[0], all: value[1], dark: value[2], light: value[3] }) : null),
    draft() {
      const old = read("vanilla-charts-studio-draft");
      return old && Object.keys({ ...old.all, ...old.dark, ...old.light }).length ? fromStyle(old) : null;
    },
    saved() {
      const old = read("vanilla-charts-studio-styles");
      return Array.isArray(old) ? old.slice(0, 40).map((style) => fromStyle(style ?? {})) : [];
    },
    adopt() {
      let old: string | null = null;
      try {
        old = localStorage.getItem("vanilla-charts-theme");
      } catch {
        return;
      }
      if (old === "light" || old === "dark") setScheme(old);
    },
  },
  importJson(state, value) {
    const next = withPart(state, sanitizePart(value));
    return {
      state: typeof value.name === "string" ? { ...next, name: sanitize({ name: value.name }).name } : next,
      taken: SCOPES.reduce((sum, scope) => sum + Object.keys(value[scope] ?? {}).length, 0),
      refused: [],
    };
  },
  importVariable(state, name, value, schemes) {
    const setting = BY_NAME.get(short(name));
    if (!setting || value === `var(${ADAPTER[name]})`) return null;
    if (!validSetting(short(name), value)) return false;
    return (setting.kind === "color" ? schemes : ["all" as const]).reduce<ThemeState>(
      (next, scheme) => withSetting(next, short(name), value, scheme),
      state,
    );
  },
  exports: [
    { id: "css", label: "CSS", language: "css", type: "text/css", scoped: true, file: (state) => `${slugOf(state.name)}.css`, text: toCss },
    { id: "setup", label: "Setup", language: "js", type: "text/javascript", file: () => "setup.js", text: toSetup },
    { id: "json", label: "JSON", language: "json", type: "application/json", file: (state) => `${slugOf(state.name)}.json`, text: toJson },
  ],
  lens: {
    read: (el) => {
      const canvas = el instanceof HTMLCanvasElement ? el : el instanceof Element ? el.querySelector("canvas") : null;
      return canvas instanceof HTMLCanvasElement ? drawn(canvas) : null;
    },
    type(name) {
      const one = BY_NAME.get(short(name));
      return one && (one.kind === "color" ? "color" : one.kind === "number" ? "length" : "number");
    },
    valid: (name, value) => validSetting(short(name), value),
    set: (state, name, value, scheme) => withSetting(state, short(name), value, scheme),
  },
};
