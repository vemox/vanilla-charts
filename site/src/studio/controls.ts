import { h, icon } from "../lib/dom.js";
import { copyText } from "../lib/code.js";
import type { Picker } from "./picker.js";
import type { BoxSetting, ChoiceSetting, ColorSetting, NumberSetting, Setting } from "./settings.js";
import { allowed, type Store } from "./state.js";

export interface Context {
  store: Store;
  picker: Picker;
  /** The color on screen for a setting that has no value of its own. */
  shown(name: string): string;
  /** Colors in use, for the picker. */
  swatches(): string[];
}

export interface Control {
  el: HTMLElement;
  /** Show what the store holds. */
  sync(): void;
}

let serial = 0;

export function control(setting: Setting, context: Context): Control {
  const { store } = context;
  const id = `set-${++serial}`;
  const value = () => store.get(setting.name);
  const set = (next: string) => {
    if (next === "" || allowed(setting.name, next)) store.set(setting.name, next);
  };
  const part =
    setting.kind === "color" ? colorPart(setting, context, id, value, set)
    : setting.kind === "number" ? numberPart(setting, id, value, set)
    : setting.kind === "choice" ? choicePart(setting, id, value, set)
    : boxPart(setting, id, value, set);
  const usual = setting.kind === "color" ? "the default color" : usualText(setting);
  const reset = h(
    "button",
    { class: "setting__reset", type: "button", "aria-label": `${setting.label}: back to ${usual}`, title: `Back to ${usual}`, onclick: () => store.set(setting.name, "") },
    icon("reset"),
  );
  const variable = h("button", { class: "setting__var", type: "button", title: "Copy the name" }, `--charts-${setting.name}`);
  variable.addEventListener("click", async () => {
    const name = `--charts-${setting.name}`;
    variable.textContent = (await copyText(name)) ? "Copied" : "Could not copy";
    setTimeout(() => (variable.textContent = name), 1100);
  });
  const el = h(
    "div",
    { class: "setting", "data-kind": setting.kind, "data-name": setting.name },
    h("div", { class: "setting__head" }, h("label", { class: "setting__label", for: id, id: `${id}-label` }, setting.label), reset, part.side),
    part.body,
    h("p", { class: "setting__foot" }, variable, setting.note && h("span", {}, setting.note)),
  );
  const sync = () => {
    const changed = value() !== "";
    el.toggleAttribute("data-changed", changed);
    // Kept in place while hidden, so nothing shifts when a value changes.
    reset.toggleAttribute("data-off", !changed);
    reset.tabIndex = changed ? 0 : -1;
    part.sync();
  };
  sync();
  return { el, sync };
}

export function usualText(setting: Exclude<Setting, ColorSetting>): string {
  if (setting.kind === "number") return setting.auto?.toLowerCase() ?? `${setting.usual}${setting.unit}`;
  if (setting.kind === "choice") return setting.options.find(([option]) => option === setting.usual)?.[1].toLowerCase() ?? setting.usual;
  return setting.usual;
}

interface Part {
  body: HTMLElement;
  /** Shown at the right of the label. */
  side?: HTMLElement;
  sync(): void;
}
type Get = () => string;
type Set = (value: string) => void;

/** Do not write into a field while someone types in it. */
function fill(field: HTMLInputElement, text: string): void {
  if (document.activeElement !== field) field.value = text;
}

function colorPart(setting: ColorSetting, context: Context, id: string, get: Get, set: Set): Part {
  const swatch = h("button", { class: "chip", type: "button", "aria-label": `${setting.label}: choose a color`, "aria-haspopup": "dialog", "aria-expanded": "false" });
  const text = h("input", { class: "input", id, type: "text", spellcheck: "false", autocomplete: "off" });
  swatch.addEventListener("click", () =>
    context.picker.open(swatch, { title: setting.label, value: get(), shown: context.shown(setting.name), swatches: context.swatches(), change: set }),
  );
  text.addEventListener("input", () => {
    const next = text.value.trim();
    const ok = next === "" || CSS.supports("color", next);
    text.toggleAttribute("aria-invalid", !ok);
    if (ok) set(next);
  });
  text.addEventListener("blur", () => {
    text.removeAttribute("aria-invalid");
    text.value = get();
  });
  return {
    body: h("div", { class: "setting__color" }, swatch, text),
    sync() {
      const shown = context.shown(setting.name);
      swatch.style.setProperty("--chip", get() || shown || "transparent");
      text.placeholder = shown;
      fill(text, get());
    },
  };
}

/** Text field for a number with a unit. Arrow keys step, Shift steps by ten. Other CSS lengths are kept, unless `bare`: the canvas reads plain pixels only. */
function numberField(rule: { unit: string; step: number; min: number; max: number; bare?: boolean }, label: string, get: () => number | string, set: (value: string) => void, id?: string): HTMLInputElement {
  const field = h("input", { class: "input input--number", type: "text", inputmode: "decimal", "aria-label": id ? null : label, id, spellcheck: "false", autocomplete: "off" });
  const give = (n: number) => set(`${tidy(Math.min(rule.max, Math.max(rule.min, n)))}${rule.unit}`);
  const read = () => {
    const raw = field.value.trim().replace(",", ".");
    const match = /^(-?\d*\.?\d+)\s*([a-z%]*)$/i.exec(raw);
    if (raw === "") set("");
    else if (match && (match[2] === "" || match[2] === rule.unit)) give(Number(match[1]));
    else if (rule.unit && !rule.bare && CSS.supports("width", raw)) set(raw);
  };
  field.addEventListener("change", read);
  field.addEventListener("keydown", (event) => {
    if (event.key === "Enter") read();
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const now = Number.parseFloat(field.value || String(get())) || 0;
    const next = now + (event.key === "ArrowUp" ? 1 : -1) * rule.step * (event.shiftKey ? 10 : 1);
    give(next);
    field.value = String(tidy(Math.min(rule.max, Math.max(rule.min, next))));
  });
  field.addEventListener("focus", () => field.select());
  return field;
}

const tidy = (value: number) => Math.round(value * 1000) / 1000;

function numberPart(setting: NumberSetting, id: string, get: Get, set: Set): Part {
  const { min, max, step, unit, usual, auto } = setting;
  const range = h("input", { class: "slider", type: "range", min, max, step, "aria-labelledby": `${id}-label` });
  const bare = ["lines", "marks", "text", "hover", "motion"].includes(setting.group) || setting.name === "tooltip-radius";
  const field = numberField({ ...setting, bare }, setting.label, () => Number.parseFloat(get()) || usual, set, id);
  range.addEventListener("input", () => set(`${tidy(Number(range.value))}${unit}`));
  return {
    body: range,
    side: h("span", { class: "setting__number" }, field, h("span", { class: "setting__unit" }, unit)),
    sync() {
      const value = get();
      const plain = value === "" || (/^-?\d*\.?\d+[a-z%]*$/i.test(value) && value.endsWith(unit) && /\d$/.test(value.slice(0, value.length - unit.length)));
      const number = value === "" || !plain ? usual : Number.parseFloat(value);
      range.value = String(Number.isFinite(number) ? number : usual);
      range.style.setProperty("--fill", `${((Number(range.value) - min) / (max - min)) * 100}%`);
      range.style.setProperty("--usual", `${((usual - min) / (max - min)) * 100}%`);
      range.toggleAttribute("data-auto", value === "" && auto !== undefined);
      field.placeholder = auto?.toLowerCase() ?? String(usual);
      fill(field, value === "" ? "" : plain ? String(number) : value);
    },
  };
}

function choicePart(setting: ChoiceSetting, id: string, get: Get, set: Set): Part {
  const { options, usual, free } = setting;
  const custom = free ? h("input", { class: "input", type: "text", "aria-label": `${setting.label}: other value`, placeholder: free, spellcheck: "false", autocomplete: "off" }) : null;
  custom?.addEventListener("change", () => set(custom.value.trim()));
  const give = (value: string) => set(value === usual ? "" : value);
  if (options.length <= 4) {
    const name = `${id}-choice`;
    const inputs = options.map(([value]) => h("input", { type: "radio", name, value, onchange: () => give(value) }));
    const body = h(
      "div",
      { class: "setting__choice" },
      h("div", { class: "segments", role: "radiogroup", "aria-labelledby": `${id}-label` }, ...options.map(([, label], i) => h("label", { class: "segments__item" }, inputs[i], label))),
      custom,
    );
    return {
      body,
      sync() {
        const value = get() || usual;
        for (const input of inputs) input.checked = input.value === value;
        if (custom) fill(custom, options.some(([option]) => option === value) ? "" : value);
      },
    };
  }
  const select = h("select", { class: "select__input", id }, ...options.map(([value, label]) => h("option", { value }, label)), free && h("option", { value: "other" }, "Other…"));
  const body = h("div", { class: "setting__choice" }, h("div", { class: "select" }, select), custom);
  let other = false;
  const sync = () => {
    const value = get() || usual;
    const listed = options.some(([option]) => option === value);
    if (!listed) other = true;
    select.value = other ? "other" : value;
    custom?.toggleAttribute("hidden", !other);
    if (custom) fill(custom, listed ? "" : value);
  };
  select.addEventListener("change", () => {
    other = select.value === "other";
    if (other) {
      sync();
      custom?.focus();
    } else give(select.value);
  });
  return { body, sync };
}

/** `8px 10px` as four numbers, and the other way around. */
export function expand(value: string, count: number): string[] {
  const parts = value.trim().split(/\s+/);
  if (count === 2) return [parts[0], parts[1] ?? parts[0]];
  const [top, right = top, bottom = top, left = right] = parts;
  return [top, right, bottom, left];
}
export function shorten(parts: readonly string[]): string {
  const list = [...parts];
  if (list.length === 4 && list[3] === list[1]) list.pop();
  if (list.length === 3 && list[2] === list[0]) list.pop();
  if (list.length === 2 && list[1] === list[0]) list.pop();
  return list.join(" ");
}

function boxPart(setting: BoxSetting, id: string, get: Get, set: Set): Part {
  const count = setting.sides.length;
  const now = () => expand(get() || setting.usual, count);
  const fields = setting.sides.map((side, i) =>
    numberField(
      { unit: "px", step: 1, min: 0, max: 200 },
      `${setting.label}, ${side.toLowerCase()}`,
      () => Number.parseFloat(now()[i]) || 0,
      (value) => {
        const next = now();
        next[i] = value || expand(setting.usual, count)[i];
        const text = shorten(next.map((part) => (part === "0" ? "0px" : part)));
        set(text === shorten(expand(setting.usual, count).map((part) => (part === "0" ? "0px" : part))) ? "" : text);
      },
      i === 0 ? id : undefined,
    ),
  );
  return {
    body: h("div", { class: "setting__box" }, ...setting.sides.map((side, i) => h("label", { class: "setting__side" }, fields[i], h("span", {}, side)))),
    sync() {
      const own = get() !== "";
      const text = (part: string) => (/^-?\d*\.?\d+(px)?$/.test(part) ? String(Number.parseFloat(part)) : part);
      now().forEach((part, i) => {
        fields[i].placeholder = text(part);
        fill(fields[i], own ? text(part) : "");
      });
    },
  };
}
