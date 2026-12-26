import { colorOf } from "./color.ts";
import { isSafeColor, mixColor, parseColor } from "./math.ts";
import type { SeriesStop } from "./css-theme.ts";
import type { Theme, ThemeName } from "./types.ts";

/** Colors and font of the dark theme. */
export const DARK_THEME: Theme = {
  name: "dark",
  bg: "#121a22",
  fg: "#e7eef2",
  muted: "#8b9bab",
  faint: "#667480",
  grid: "rgba(255,255,255,0.06)",
  gridStrong: "rgba(255,255,255,0.16)",
  hairline: "rgba(255,255,255,0.22)",
  good: "#2fcf8d",
  bad: "#f0586d",
  accent: "#15c6e1",
  marker: "#121a22",
  fontFamily: '"IBM Plex Sans", "Instrument Sans", Inter, -apple-system, sans-serif',
  fontSize: 11,
};

/** Colors and font of the light theme. */
export const LIGHT_THEME: Theme = {
  name: "light",
  bg: "#fffdf8",
  fg: "#1c242c",
  muted: "#5c6b76",
  faint: "#7d8b96",
  grid: "rgba(16,20,24,0.08)",
  gridStrong: "rgba(16,20,24,0.16)",
  hairline: "rgba(16,20,24,0.28)",
  good: "#128a5b",
  bad: "#cc1137",
  accent: "#0f766e",
  marker: "#fffdf8",
  fontFamily: DARK_THEME.fontFamily,
  fontSize: 11,
};

const THEMES: Record<ThemeName, Theme> = {
  dark: DARK_THEME,
  light: LIGHT_THEME,
};

/** A complete theme from a name or from some of its values. The rest comes from the dark or the light one. */
export function resolveTheme(input?: ThemeName | Partial<Theme> | null): Theme {
  if (!input) return { ...DARK_THEME };
  if (typeof input === "string") return { ...(THEMES[input] ?? DARK_THEME) };
  const base = input.name === "light" ? LIGHT_THEME : DARK_THEME;
  const given = Object.fromEntries(
    Object.entries(input)
      .filter(([, value]) => value != null)
      .map(([key, value]) => [key, key === "fontFamily" ? value : plainColor(value)]),
  );
  const theme = { ...base, ...given, name: base.name };
  if (given.marker == null && given.bg != null) theme.marker = cardColor(theme.bg, base.marker);
  return theme;
}

function plainColor(value: unknown): unknown {
  return Array.isArray(value) ? value.map(plainColor) : (colorOf(value) ?? value);
}

/** Color of gaps and rings on a card with background `bg`. A translucent one lies over the stock card. */
export function cardColor(bg: string, stock: string): string {
  if (!isSafeColor(bg)) return stock;
  const { r, g, b, a } = parseColor(bg);
  return a >= 1 ? bg : mixColor(stock, `rgb(${r},${g},${b})`, a);
}

export function themeFont(theme: Theme): string {
  const weight = theme.fontWeight && theme.fontWeight > 0 ? theme.fontWeight : 400;
  return `${weight} ${theme.fontSize}px ${theme.fontFamily}`;
}

/**
 * Series colors for dark cards. Neighbors stay apart for color-blind readers
 * (worst pair ΔE 11.8), and each has at least 3:1 contrast on the card.
 */
export const PALETTE_RAW: ReadonlyArray<SeriesStop> = [
  { a: "#15c6e1", b: "#00aec9" },
  { a: "#a473ee", b: "#905dda" },
  { a: "#2fcf8d", b: "#0cb878" },
  { a: "#e9445c", b: "#d22a4a" },
  { a: "#f1b12b", b: "#d99a05" },
  { a: "#e356a2", b: "#cc408e" },
  { a: "#498fee", b: "#3179d9" },
  { a: "#3dcab8", b: "#1cb3a2" },
];

/** The same hues for light cards, in steps dark enough to read there. */
export const PALETTE_LIGHT: ReadonlyArray<SeriesStop> = [
  { a: "#0395b7", b: "#0081a2" },
  { a: "#7b3ecf", b: "#6826bb" },
  { a: "#17a35f", b: "#008e4e" },
  { a: "#cc1137", b: "#b4002b" },
  { a: "#d07c08", b: "#be6e00" },
  { a: "#c92a88", b: "#b30876" },
  { a: "#1f5ed9", b: "#0848c3" },
  { a: "#01948a", b: "#008077" },
];
