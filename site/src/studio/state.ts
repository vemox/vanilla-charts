import { BY_NAME } from "./settings.js";

export type Scheme = "dark" | "light";
export type Vars = Record<string, string>;

/** Names are without `--charts-`. Colors belong to a scheme, everything else is shared. */
export interface Style {
  name: string;
  all: Vars;
  dark: Vars;
  light: Vars;
}

export const empty = (): Style => ({ name: "Library default", all: {}, dark: {}, light: {} });
export const isColor = (name: string): boolean => BY_NAME.get(name)?.kind === "color";

/** A value from a link or a file. It may style a chart, but not load anything. */
export function allowed(name: string, value: unknown): value is string {
  return (
    BY_NAME.has(name) &&
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= 200 &&
    !/[;{}<>\\]|url\s*\(|image-set|@import/i.test(value)
  );
}

/** Keep what is valid and drop the rest. */
export function clean(input: unknown): Style {
  const raw = (typeof input === "object" && input ? input : {}) as Partial<Record<keyof Style, unknown>>;
  const vars = (part: unknown, colors: boolean): Vars =>
    Object.fromEntries(
      Object.entries((typeof part === "object" && part ? part : {}) as Vars).filter(
        ([name, value]) => allowed(name, value) && isColor(name) === colors,
      ),
    );
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 40) : "Imported style";
  return { name, all: vars(raw.all, false), dark: vars(raw.dark, true), light: vars(raw.light, true) };
}

const DRAFT = "vanilla-charts-studio-draft";
const SAVED = "vanilla-charts-studio-styles";

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** The style being edited, with undo, redo, and a draft that survives a reload. */
export class Store {
  style: Style;
  scheme: Scheme;
  private past: string[] = [];
  private future: string[] = [];
  private listeners = new Set<() => void>();
  private last = { key: "", at: 0 };

  constructor(style: Style, scheme: Scheme) {
    this.style = style;
    this.scheme = scheme;
  }

  static draft(): Style | null {
    const draft = read(DRAFT);
    return draft ? clean(draft) : null;
  }

  listen(run: () => void): void {
    this.listeners.add(run);
  }

  private tell(): void {
    write(DRAFT, this.style);
    for (const run of this.listeners) run();
  }

  /** Remember the style before a change. Steps of one drag become one entry. */
  private mark(key: string): void {
    const now = performance.now();
    if (!key || key !== this.last.key || now - this.last.at > 700) {
      this.past.push(JSON.stringify(this.style));
      if (this.past.length > 200) this.past.shift();
    }
    this.last = { key, at: now };
    this.future = [];
  }

  get(name: string, scheme: Scheme = this.scheme): string {
    return (isColor(name) ? this.style[scheme] : this.style.all)[name] ?? "";
  }

  /** Set one value. An empty one goes back to the default. */
  set(name: string, value: string): void {
    if (value === this.get(name)) return;
    this.mark(`${name}:${this.scheme}`);
    this.christen();
    this.put(name, value, this.scheme);
    this.tell();
  }

  /** Set several at once, as one step. */
  patch(changes: { all?: Vars; dark?: Vars; light?: Vars }, key = ""): void {
    this.mark(key);
    this.christen();
    for (const part of ["all", "dark", "light"] as const)
      for (const [name, value] of Object.entries(changes[part] ?? {})) this.put(name, value, part === "light" ? "light" : "dark");
    this.tell();
  }

  /** A changed default is no longer the default. */
  private christen(): void {
    if (this.style.name === "Library default") this.style.name = "My style";
  }

  private put(name: string, value: string, scheme: Scheme): void {
    const part = isColor(name) ? this.style[scheme] : this.style.all;
    if (value) part[name] = value;
    else delete part[name];
  }

  replace(style: Style): void {
    this.mark("");
    this.style = structuredClone(style);
    this.tell();
  }

  rename(name: string): void {
    this.mark("name");
    this.style.name = name.slice(0, 40);
    this.tell();
  }

  look(scheme: Scheme): void {
    if (this.scheme === scheme) return;
    this.scheme = scheme;
    for (const run of this.listeners) run();
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }
  get canRedo(): boolean {
    return this.future.length > 0;
  }
  undo(): void {
    this.travel(this.past, this.future);
  }
  redo(): void {
    this.travel(this.future, this.past);
  }
  private travel(from: string[], to: string[]): void {
    const next = from.pop();
    if (next === undefined) return;
    to.push(JSON.stringify(this.style));
    this.style = JSON.parse(next) as Style;
    this.last = { key: "", at: 0 };
    this.tell();
  }

  /** Names that differ from the library in the scheme on screen, or in either. */
  changed(any = false): string[] {
    const { all, dark, light } = this.style;
    const colors = any ? { ...dark, ...light } : this.style[this.scheme];
    return [...Object.keys(all), ...Object.keys(colors)];
  }

  /** What the stage applies. */
  vars(scheme: Scheme): Vars {
    return { ...this.style.all, ...this.style[scheme] };
  }

  saved(): Style[] {
    const list = read(SAVED);
    return Array.isArray(list) ? list.slice(0, 40).map(clean) : [];
  }
  /** Keep the style under its name. False when the browser blocks storage. */
  save(): boolean {
    return write(SAVED, [structuredClone(this.style), ...this.saved().filter(({ name }) => name !== this.style.name)].slice(0, 40));
  }
  forget(name: string): void {
    write(SAVED, this.saved().filter((style) => style.name !== name));
    for (const run of this.listeners) run();
  }
}

/** The style as text for a link: JSON in URL-safe Base64. */
export function encode(style: Style): string {
  const bytes = new TextEncoder().encode(JSON.stringify([style.name, style.all, style.dark, style.light]));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decode(text: string): Style | null {
  try {
    const raw = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    const [name, all, dark, light] = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    return clean({ name, all, dark, light });
  } catch {
    return null;
  }
}
