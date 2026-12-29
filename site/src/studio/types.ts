import type { Scheme } from "../../docs-kit/plugin.js";

export type { Scheme };
export type Scope = "all" | Scheme;
export type Values = Record<string, string>;
export type Scoped = Record<Scope, Values>;
export type Read = (value: string) => string;
export type Harmony = "wheel" | "analogous" | "split" | "triad" | "duo" | "single";
export type Share = "vivid" | "spread" | "ground";

export interface ChartPart extends Scoped {
  harmony: Harmony;
  vivid: number;
  spread: number;
  ground: number;
}

export interface ThemeState {
  name: string;
  base: string;
  primary: string;
  primaryDark: string | null;
  mode: string;
  selector: string;
  parts: { charts?: ChartPart };
}

export type BuiltTheme = ReturnType<typeof import("../../docs-kit/studio/model.js").build>;
