import { apart, contrast, hex, over, parse, readable, type Rgba } from "./color.js";
import type { Probe } from "./probe.js";
import type { Vars } from "./state.js";

export interface Check {
  label: string;
  /** Measured value, such as `4.6 : 1`. */
  value: string;
  ok: boolean;
  /** What is wrong and what helps. Empty when nothing is. */
  hint: string;
  /** Colors that pass, by name. Empty when there is no single answer. */
  fix: Vars;
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };
const SERIES = Array.from({ length: 8 }, (_, i) => `series-${i + 1}`);
const READERS = { normal: "everyone", protan: "red-blind readers", deutan: "green-blind readers", tritan: "blue-blind readers" };

const ratio = (value: number) => `${(Math.floor(value * 10) / 10).toFixed(1)} : 1`;

/** Can the colors of one scheme be read, and told apart? Limits from WCAG 2.2: 4.5 for text, 3 for graphics. */
export function inspect(probe: Probe, scheme: "dark" | "light"): Check[] {
  // A translucent card lies on a page we do not know. Take the plain one of the scheme.
  const page = scheme === "dark" ? BLACK : WHITE;
  const solid = (name: string, ground: Rgba) => over(parse(probe.color(name)) ?? page, ground);
  const card = solid("background", page);
  const out: Check[] = [];

  const text = (label: string, name: string, ground: Rgba) => {
    const color = solid(name, ground);
    const value = contrast(color, ground);
    const ok = value >= 4.5;
    out.push({ label, value: ratio(value), ok, hint: ok ? "" : "Needs 4.5 : 1", fix: ok ? {} : { [name]: hex(readable(color, ground, 4.5)) } });
  };
  text("Text on the card", "foreground", card);
  text("Quiet text on the card", "muted-color", card);
  text("Tooltip text", "tooltip-color", solid("tooltip-background", card));

  const colors = SERIES.map((name) => solid(name, card));
  const values = colors.map((color) => contrast(color, card));
  const low = values.flatMap((value, i) => (value < 3 ? [i] : []));
  out.push({
    label: "Series on the card",
    value: ratio(Math.min(...values)),
    ok: low.length === 0,
    hint: low.length === 0 ? "" : `Series ${low.map((i) => i + 1).join(", ")} below 3 : 1`,
    fix: Object.fromEntries(low.map((i) => [SERIES[i], hex(readable(colors[i], card, 3))])),
  });

  // Series meet in the order of their slots, so neighbors matter most.
  let worst = { gap: Infinity, at: 0, who: "" };
  for (let i = 0; i < 7; i++) {
    const { gap, vision } = apart(colors[i], colors[i + 1]);
    if (gap < worst.gap) worst = { gap, at: i, who: READERS[vision] };
  }
  out.push({
    label: "Neighbors told apart",
    value: worst.gap >= 1 ? "Yes" : `${worst.at + 1} and ${worst.at + 2}`,
    ok: worst.gap >= 1,
    hint: worst.gap >= 1 ? "" : `Too close for ${worst.who}`,
    fix: {},
  });
  return out;
}
