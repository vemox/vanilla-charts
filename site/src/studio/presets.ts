import { hex, parse, readable, type Rgba } from "./color.js";
import type { Style } from "./state.js";

interface Spec {
  name: string;
  note: string;
  /** Card, text, quiet text. */
  dark: readonly [string, string, string];
  light: readonly [string, string, string];
  /** Neighbors differ for every kind of color vision, and each has 3 : 1 on its card. */
  series: Record<"dark" | "light", readonly string[]>;
  good?: string;
  bad?: string;
  heat?: readonly [string, string, string];
  all?: Record<string, string>;
  /** Extra colors of one scheme. */
  only?: { dark?: Record<string, string>; light?: Record<string, string> };
}

const SPECS: readonly Spec[] = [
  {
    name: "Harbor",
    note: "Deep water, signal lamps",
    dark: ["#0c2530", "#e9f2f2", "#93b4bd"],
    light: ["#f4f9f9", "#0c2530", "#4b6b75"],
    series: {
      dark: ["#f6b352", "#5cc8d7", "#f2785c", "#b4a5e8", "#75d17d", "#c9dad8", "#ddba49", "#3f9fb5"],
      light: ["#c18109", "#259baa", "#e46b50", "#9586c7", "#1f8133", "#829190", "#786100", "#3b9cb2"],
    },
    good: "#8fd694",
    bad: "#f2785c",
    heat: ["#154556", "#3f9fb5", "#f6b352"],
  },
  {
    name: "Newsprint",
    note: "Ink, one red, square corners",
    dark: ["#1b1a18", "#f3f1ec", "#aaa59a"],
    light: ["#f3f1ec", "#191919", "#5d5a54"],
    series: {
      dark: ["#f3f1ec", "#7d7a72", "#c72331", "#a8a49a", "#4f6b82", "#b99a5b", "#d8d2c4", "#d0605e"],
      light: ["#191919", "#7d7a72", "#c0182b", "#8c897f", "#3f5a70", "#a38546", "#4c4a45", "#d0605e"],
    },
    good: "#3f5a70",
    bad: "#c0182b",
    heat: ["#e4dfd3", "#b99a5b", "#c0182b"],
    all: { "font-family": "Georgia, serif", "border-radius": "0px", "bar-radius": "0px", "cell-radius": "0px", "legend-dot-radius": "0px", "tooltip-radius": "0px", "title-size": "1.1rem", "zoom-radius": "0px" },
  },
  {
    name: "Orchard",
    note: "Fruit on dark leaves, soft shapes",
    dark: ["#17231a", "#f0efdd", "#a7b59c"],
    light: ["#fbfaf0", "#1d2a20", "#5c6b54"],
    series: {
      dark: ["#e07856", "#ecbac4", "#b9d66b", "#6fae8d", "#f2cf63", "#ffffff", "#8fa3d1", "#c98d4a"],
      light: ["#d97250", "#836c71", "#7f992a", "#306e50", "#ae8c06", "#6b6545", "#7d91be", "#bf8440"],
    },
    good: "#b9d66b",
    bad: "#e07856",
    heat: ["#2c4431", "#6fae8d", "#f2cf63"],
    all: { "bar-radius": "8px", "border-radius": "20px", "line-width": "1.5px", "cell-radius": "6px", gap: "3px" },
  },
  {
    name: "Signal",
    note: "Road signs and a mono face",
    dark: ["#101828", "#f5f7fa", "#98a4b5"],
    light: ["#ffffff", "#101828", "#556070"],
    series: {
      dark: ["#1f5edb", "#8a94a3", "#ba2273", "#6e52c7", "#d4351c", "#0f8fa8", "#e09600", "#0a7d4b"],
      light: ["#1554d1", "#8a94a3", "#b3186d", "#6b4fc4", "#d4351c", "#0f8fa8", "#c88500", "#0a7d4b"],
    },
    good: "#0a7d4b",
    bad: "#d4351c",
    all: { "font-family": '"IBM Plex Mono", monospace', "border-radius": "4px", "bar-radius": "2px", "line-width": "1.5px", "grid-dash": "1 3", "tooltip-radius": "4px", "zoom-radius": "4px" },
  },
  {
    name: "Terminal",
    note: "Phosphor green on black glass",
    dark: ["#07100b", "#c8f5d5", "#6fa583"],
    light: ["#f2faf4", "#0a2413", "#48705a"],
    series: {
      dark: ["#3ddc84", "#c2f4d5", "#1f9d5b", "#d3ffe3", "#cee220", "#74c7a0", "#bef173", "#4aa3a0"],
      light: ["#00a55b", "#10603b", "#1f9d5b", "#54665b", "#889600", "#12714e", "#998e00", "#439d9a"],
    },
    good: "#3ddc84",
    bad: "#ffb000",
    heat: ["#0d2a18", "#1f9d5b", "#d3ffe3"],
    all: { "font-family": '"IBM Plex Mono", monospace', "border-radius": "0px", "bar-radius": "0px", "cell-radius": "0px", "fill-opacity": "0.5", "grid-dash": "1 3", "point-radius": "2px", "tooltip-radius": "0px", "legend-dot-radius": "0px", "zoom-radius": "0px" },
  },
  {
    name: "Blueprint",
    note: "White ink on blue paper",
    dark: ["#0b3a66", "#f2f8ff", "#a8c9e8"],
    light: ["#eef6fd", "#0b3a66", "#4a7196"],
    series: {
      dark: ["#ffffff", "#8fd0ff", "#ffd166", "#c4e4ff", "#ff9f80", "#b8f0dc", "#5fa8e6", "#d7c9ff"],
      light: ["#0b3a66", "#2f7fc4", "#b8720a", "#2b7f6b", "#7a63b8", "#c2553a", "#4e5e6e", "#4591cc"],
    },
    good: "#b8f0dc",
    bad: "#ff9f80",
    heat: ["#124a7d", "#5fa8e6", "#ffffff"],
    all: { "border-radius": "2px", "bar-radius": "0px", "ring-width": "2px", "fill-opacity": "0.6", "reference-dash": "8 4", "zoom-radius": "2px" },
  },
  {
    name: "Sorbet",
    note: "Pastels with generous corners",
    dark: ["#2a2233", "#fbf3fa", "#b9a6c6"],
    light: ["#fffafc", "#3a2b45", "#7a667f"],
    series: {
      dark: ["#ff8fa3", "#8ecdf0", "#ffcf87", "#7fd1c7", "#ffa285", "#c6a8f0", "#a3dcb5", "#e6a5d8"],
      light: ["#dc7085", "#6394bd", "#b68941", "#4c9e95", "#cd6d51", "#a083c8", "#659c78", "#b280b9"],
    },
    good: "#7fd1a0",
    bad: "#ff7a90",
    heat: ["#ffe6ec", "#c6a8f0", "#5f55b8"],
    all: { "border-radius": "24px", "bar-radius": "12px", "cell-radius": "8px", gap: "4px", "legend-dot-radius": "50px", "tooltip-radius": "16px", "zoom-radius": "14px" },
  },
  {
    name: "Graphite",
    note: "Grays and one orange",
    dark: ["#1a1b1d", "#f1f1f0", "#9c9d9f"],
    light: ["#fcfcfb", "#1a1b1d", "#646668"],
    series: {
      dark: ["#ff6b1a", "#a0a3a6", "#6b6e72", "#c7c9cb", "#ff9347", "#aeb1b4", "#7d8084", "#dcdedf"],
      light: ["#f46100", "#8e9194", "#5a5d61", "#8f9193", "#d36900", "#8f9295", "#606367", "#909293"],
    },
    good: "#8e9194",
    bad: "#ff6b1a",
    heat: ["#2b2d30", "#7d8084", "#ff6b1a"],
    all: { "border-radius": "8px", "bar-radius": "2px", "border-width": "0px", "header-border-width": "0px" },
  },
  {
    name: "Ember",
    note: "Heat map from coal to flame",
    dark: ["#1c1210", "#fbeee6", "#b99a8c"],
    light: ["#fff9f4", "#33170f", "#855f50"],
    series: {
      dark: ["#ff7a45", "#8d6a9f", "#edae88", "#b23a48", "#f29e4c", "#6fb1a0", "#ffc857", "#d1495b"],
      light: ["#ea6730", "#8d6a9f", "#bf835e", "#b23a48", "#cd7c22", "#599b8b", "#bb8900", "#d1495b"],
    },
    good: "#6fb1a0",
    bad: "#d1495b",
    heat: ["#4a1f1a", "#d1495b", "#ffc857"],
    all: { "border-radius": "10px", "donut-thickness": "0.24" },
  },
  {
    name: "High contrast",
    note: "Strong text, thick lines, large type",
    dark: ["#000000", "#ffffff", "#d6d6d6"],
    light: ["#ffffff", "#000000", "#333333"],
    series: {
      dark: ["#4da3ff", "#ff5c8a", "#ffb000", "#2fd6a3", "#c49bff", "#ff8a4d", "#9be7ff", "#ffe14d"],
      light: ["#4096f1", "#fb5987", "#c68800", "#00a97e", "#a87fe0", "#e67435", "#529db4", "#a99100"],
    },
    good: "#2fd6a3",
    bad: "#ff5c8a",
    all: { "line-width": "3px", "font-size": "13px", "font-weight": "500", "axis-width": "2px", "point-radius": "4.5px", "border-width": "2px", "hover-opacity": "0.25", "cursor-width": "2px", "legend-size": "0.86rem" },
    only: { dark: { "border-color": "#ffffff", "grid-color": "#5c5c5c" }, light: { "border-color": "#000000", "grid-color": "#b5b5b5" } },
  },
];

function build(spec: Spec): Style {
  const scheme = (name: "dark" | "light"): Record<string, string> => {
    const [background, foreground, muted] = spec[name];
    const ground = parse(background) as Rgba;
    // Gain and loss are given once and moved until they read on this card.
    const fit = (color: string) => hex(readable(parse(color) as Rgba, ground, 3));
    const out: Record<string, string> = { background, foreground, "muted-color": muted };
    spec.series[name].forEach((color, i) => (out[`series-${i + 1}`] = color));
    out.primary = out["series-1"];
    if (spec.good) out.good = fit(spec.good);
    if (spec.bad) out.bad = fit(spec.bad);
    if (spec.heat) spec.heat.forEach((color, i) => (out[["heat-low", "heat-mid", "heat-high"][i]] = color));
    return { ...out, ...spec.only?.[name] };
  };
  return { name: spec.name, all: { ...spec.all }, dark: scheme("dark"), light: scheme("light") };
}

export interface Preset {
  name: string;
  note: string;
  style: Style;
}

export const PRESETS: readonly Preset[] = [
  { name: "Library default", note: "Nothing set", style: { name: "Library default", all: {}, dark: {}, light: {} } },
  ...SPECS.map((spec) => ({ name: spec.name, note: spec.note, style: build(spec) })),
];
