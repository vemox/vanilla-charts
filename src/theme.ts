import type { Theme, ThemeName } from "./types.ts";

export const DARK_THEME: Theme = {
  name: "dark",
  bg: "#121a22",
  fg: "#e7eef2",
  muted: "#8b9bab",
  faint: "#667480",
  grid: "rgba(255,255,255,0.06)",
  gridStrong: "rgba(255,255,255,0.16)",
  hairline: "rgba(255,255,255,0.22)",
  good: "#34d399",
  bad: "#fb7185",
  accent: "#22d3ee",
  marker: "#121a22",
  fontFamily: '"IBM Plex Sans", "Instrument Sans", Inter, -apple-system, sans-serif',
  fontSize: 11,
};

export const LIGHT_THEME: Theme = {
  name: "light",
  bg: "#f4f1ea",
  fg: "#1c242c",
  muted: "#5c6b76",
  faint: "#7d8b96",
  grid: "rgba(16,20,24,0.08)",
  gridStrong: "rgba(16,20,24,0.16)",
  hairline: "rgba(16,20,24,0.28)",
  good: "#0f8f6f",
  bad: "#c2414b",
  accent: "#0f766e",
  marker: "#f4f1ea",
  fontFamily: DARK_THEME.fontFamily,
  fontSize: 11,
};

const THEMES: Record<ThemeName, Theme> = {
  dark: DARK_THEME,
  light: LIGHT_THEME,
};

export function resolveTheme(input?: ThemeName | Partial<Theme> | null): Theme {
  if (!input) return { ...DARK_THEME };
  if (typeof input === "string") return { ...(THEMES[input] ?? DARK_THEME) };
  const base = input.name === "light" ? LIGHT_THEME : DARK_THEME;
  const given = Object.fromEntries(Object.entries(input).filter(([, value]) => value != null));
  return { ...base, ...given, name: base.name };
}

export function themeFont(theme: Theme): string {
  const weight = theme.fontWeight && theme.fontWeight > 0 ? theme.fontWeight : 400;
  return `${weight} ${theme.fontSize}px ${theme.fontFamily}`;
}
