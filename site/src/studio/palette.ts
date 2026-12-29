import type { Scheme } from "./types.ts";

export const PALETTE: Record<Scheme, string[]> = {
  light: ["#087a71", "#8a63c9", "#c05a12", "#0b7fb0", "#8f6a10", "#4f5bd5", "#b8327a", "#5f7d0a"],
  dark: ["#35e0c0", "#c4a7ff", "#f2995e", "#4cc3f5", "#e0b64a", "#8f9bff", "#f27ab5", "#b5d654"],
};

export const ADAPTER: Record<string, string> = {
  "--charts-background": "--vui-surface-elevated",
  "--charts-foreground": "--vui-foreground",
  "--charts-muted-color": "--vui-text-muted",
  "--charts-faint-color": "--vui-text-muted",
  "--charts-primary": "--vui-primary",
  "--charts-border-color": "--vui-border",
  "--charts-border-radius": "--vui-radius-lg",
  "--charts-font-family": "--vui-font-sans",
  "--charts-good": "--vui-success",
  "--charts-bad": "--vui-danger",
};
