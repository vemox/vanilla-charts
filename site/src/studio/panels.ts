import { h, icon } from "../lib/dom.js";
import { inspect } from "./checks.js";
import { contrast, generate, HARMONIES, over, parse, reorder, separate, type Harmony, type Recipe } from "./color.js";
import type { Context } from "./controls.js";
import { PRESETS } from "./presets.js";
import type { Probe } from "./probe.js";
import { GROUPS, settingsOf, type GroupId } from "./settings.js";
import type { Scheme, Style, Vars } from "./state.js";

export interface Panel {
  el: HTMLElement;
  sync(): void;
}

const same = (a: Style, b: Style) =>
  (["all", "dark", "light"] as const).every((part) => {
    const [x, y] = [a[part], b[part]];
    return Object.keys(x).length === Object.keys(y).length && Object.keys(x).every((name) => x[name] === y[name]);
  });

const SERIES = Array.from({ length: 8 }, (_, i) => `series-${i + 1}`);
const BARS = [46, 72, 38, 90, 60, 80, 52, 68];

/** A style as a small picture: its card, its name in its text color, eight bars in its series colors. */
function plate(style: Style, note: string, scheme: Scheme, base: Probe): HTMLElement {
  const vars = style[scheme];
  const el = h("span", { class: "plate", "aria-hidden": "true" });
  el.style.setProperty("--plate", vars.background ?? base.color("background"));
  el.style.setProperty("--plate-ink", vars.foreground ?? base.color("foreground"));
  el.style.setProperty("--plate-soft", vars["muted-color"] ?? base.color("muted-color"));
  if (style.all["font-family"]) el.style.fontFamily = style.all["font-family"];
  const bars = h("span", { class: "plate__bars" });
  bars.style.setProperty("--plate-round", `${Math.min(4, Number.parseFloat(style.all["bar-radius"] ?? "4") / 2)}px`);
  BARS.forEach((height, i) => {
    const bar = h("span");
    bar.style.height = `${height}%`;
    bar.style.background = vars[`series-${i + 1}`] ?? base.color(`series-${i + 1}`);
    bars.append(bar);
  });
  el.append(h("span", { class: "plate__name" }, style.name), h("span", { class: "plate__note" }, note), bars);
  return el;
}

/** Presets, own styles, and the map of all groups. `plain` are probes without a style. */
export function startPanel(context: Context, plain: Record<Scheme, Probe>, open: (group: GroupId) => void): Panel {
  const { store } = context;
  const presets = h("div", { class: "plates" });
  const saved = h("div", { class: "plates" });
  const savedBox = h("section", { class: "block" }, h("h3", { class: "block__title" }, "Your styles"), saved);
  const map = h(
    "ul",
    { class: "map" },
    ...GROUPS.filter(({ id }) => id !== "start").map(({ id, name, note }) =>
      h(
        "li",
        {},
        h("button", { class: "map__row", type: "button", onclick: () => open(id) }, h("span", { class: "map__name" }, name), h("span", { class: "map__note" }, note), h("span", { class: "map__count" }, String(settingsOf(id).length))),
      ),
    ),
  );
  const button = (style: Style, note: string) =>
    h("button", { class: "plates__item", type: "button", "aria-label": note ? `${style.name}: ${note}` : style.name, "aria-pressed": String(same(style, store.style)), onclick: () => store.replace(style) }, plate(style, note, store.scheme, plain[store.scheme]));
  return {
    el: h(
      "div",
      {},
      h("section", { class: "block" }, h("h3", { class: "block__title" }, "Start from a preset"), h("p", { class: "block__note" }, "Each one has dark and light colors. You can undo a preset like any other change."), presets),
      savedBox,
      h("section", { class: "block" }, h("h3", { class: "block__title" }, "What you can change"), h("p", { class: "block__note" }, "Or press “Pick on the chart” above the preview and click a part."), map),
    ),
    sync() {
      presets.replaceChildren(...PRESETS.map(({ style, note }) => button(style, note)));
      const own = store.saved();
      savedBox.hidden = own.length === 0;
      saved.replaceChildren(
        ...own.map((style) =>
          h(
            "div",
            { class: "plates__own" },
            button(style, ""),
            h("button", { class: "btn", "data-shape": "small", type: "button", "aria-label": `Delete ${style.name}`, title: "Delete", onclick: () => store.forget(style.name) }, icon("trash")),
          ),
        ),
      );
    },
  };
}

/** Brand color in, eight series colors for both schemes out. */
export function palettePanel(context: Context, probes: Record<Scheme, Probe>): Panel {
  const { store, picker } = context;
  const recipe: Recipe = { brand: "", harmony: "wheel", vivid: 1, spread: 1, tint: 0.5 };
  let used = false;
  const make = () => {
    used = true;
    const full = { ...recipe, brand: recipe.brand || context.shown("series-1") };
    store.patch(generate(full), "generate");
  };

  const brand = h("button", { class: "chip chip--large", type: "button", "aria-label": "Choose the brand color", "aria-haspopup": "dialog", "aria-expanded": "false" });
  const brandText = h("input", { class: "input", type: "text", "aria-label": "Brand color", spellcheck: "false", autocomplete: "off" });
  const setBrand = (value: string) => {
    recipe.brand = value;
    make();
    sync();
  };
  brand.addEventListener("click", () =>
    picker.open(brand, { title: "Brand color", value: recipe.brand, shown: context.shown("series-1"), swatches: context.swatches(), change: (value) => value && setBrand(value) }),
  );
  brandText.addEventListener("change", () => {
    if (parse(brandText.value)) setBrand(brandText.value.trim());
    else sync();
  });
  const harmony = h("select", { class: "select__input", "aria-label": "Harmony" }, ...HARMONIES.map(([value, label]) => h("option", { value }, label)));
  harmony.addEventListener("change", () => {
    recipe.harmony = harmony.value as Harmony;
    make();
  });
  const dial = (label: string, key: "vivid" | "spread" | "tint", max: number) => {
    const input = h("input", { class: "slider", type: "range", min: "0", max, step: "0.05" });
    const paint = () => input.style.setProperty("--fill", `${(recipe[key] / max) * 100}%`);
    input.value = String(recipe[key]);
    input.addEventListener("input", () => {
      recipe[key] = Number(input.value);
      paint();
      make();
    });
    paint();
    return h("label", { class: "dial" }, h("span", {}, label), input);
  };
  const surprise = h("button", { class: "btn", type: "button" }, icon("shuffle"), "Surprise me");
  surprise.addEventListener("click", () => {
    const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
    recipe.brand = `oklch(${(0.6 + Math.random() * 0.18).toFixed(2)} ${(0.1 + Math.random() * 0.12).toFixed(2)} ${Math.floor(Math.random() * 360)})`;
    recipe.harmony = pick(HARMONIES)[0];
    harmony.value = recipe.harmony;
    make();
    sync();
  });

  const swap = (a: number, b: number) => {
    const read = (i: number, end: string) => context.shown(`series-${i}${end}`);
    const change: Vars = {};
    for (const [to, from] of [[a, b], [b, a]]) {
      change[`series-${to}`] = store.get(`series-${from}`) || read(from, "");
      if (store.get("series-1-end") || store.get(`series-${from}-end`) || store.get(`series-${to}-end`)) change[`series-${to}-end`] = store.get(`series-${from}-end`);
    }
    store.patch({ [store.scheme]: change });
  };
  const chips = Array.from({ length: 8 }, (_, i) => {
    const name = `series-${i + 1}`;
    const mark = h("span", { class: "series__mark" }, String(i + 1));
    const text = h("span", { class: "series__hex" });
    const ratio = h("span", { class: "series__ratio" });
    const chip = h("button", { class: "series__item", type: "button", "aria-haspopup": "dialog", "aria-expanded": "false" }, mark, text, ratio);
    const open = (): void =>
      picker.open(chip, {
        title: `Series ${i + 1}`,
        value: store.get(name),
        shown: context.shown(name),
        swatches: context.swatches(),
        change: (value) => store.set(name, value),
        move: {
          left: i > 0 ? () => (swap(i + 1, i), chips[i - 1].open()) : undefined,
          right: i < 7 ? () => (swap(i + 1, i + 2), chips[i + 1].open()) : undefined,
        },
      });
    chip.addEventListener("click", open);
    return {
      chip,
      open,
      sync() {
        const color = context.shown(name);
        const ground = parse(context.shown("background"));
        const own = parse(color);
        chip.style.setProperty("--chip", color);
        chip.toggleAttribute("data-changed", store.get(name) !== "");
        text.textContent = color;
        const value = ground && own ? contrast(over(own, { ...ground, a: 1 }), { ...ground, a: 1 }) : 0;
        ratio.textContent = value ? `${value.toFixed(1)} : 1` : "";
        ratio.toggleAttribute("data-low", value > 0 && value < 3);
        chip.setAttribute("aria-label", `Series ${i + 1}, ${color}, contrast ${value.toFixed(1)}`);
      },
    };
  });

  const checks = h("div", { class: "checks" });
  const fixAll = h("button", { class: "btn", type: "button" }, "Fix all");
  const fixes = (): Record<Scheme, Vars> => {
    const of = (scheme: Scheme) => Object.assign({}, ...inspect(probes[scheme], scheme).map(({ fix }) => fix)) as Vars;
    return { dark: of("dark"), light: of("light") };
  };
  fixAll.addEventListener("click", () => {
    const patch = fixes();
    for (const scheme of ["dark", "light"] as const) {
      if (inspect(probes[scheme], scheme).every(({ ok }) => ok)) continue;
      const now: Vars = Object.fromEntries(["background", ...SERIES].map((name) => [name, patch[scheme][name] ?? probes[scheme].color(name)]));
      const better = separate(now);
      for (const name of SERIES) if (better[name] !== probes[scheme].color(name)) patch[scheme][name] = better[name];
    }
    store.patch(patch);
  });
  const sort = h("button", { class: "btn", type: "button" }, "Reorder the series");
  sort.addEventListener("click", () => {
    const now = (scheme: Scheme) => Object.fromEntries(SERIES.map((name) => [name, probes[scheme].color(name)]));
    store.patch(reorder(now("dark"), now("light")));
  });

  function sync(): void {
    // Before the first use the generator starts from the color on screen.
    const color = (used && recipe.brand) || context.shown("series-1");
    brand.style.setProperty("--chip", color);
    if (document.activeElement !== brandText) brandText.value = color;
    for (const chip of chips) chip.sync();
    let open = false;
    let mixed = false;
    checks.replaceChildren(
      ...(["dark", "light"] as const).map((scheme) =>
        h(
          "div",
          { class: "checks__half" },
          h("h4", { class: "checks__name" }, scheme === "dark" ? "Dark" : "Light"),
          h(
            "ul",
            {},
            ...inspect(probes[scheme], scheme).map(({ label, value, ok, hint, fix }) => {
              open ||= !ok;
              mixed ||= !ok && Object.keys(fix).length === 0;
              return h("li", { class: "checks__row", "data-ok": ok }, icon(ok ? "check" : "warn"), h("span", {}, label, hint && h("span", { class: "checks__hint" }, hint)), h("span", { class: "checks__value" }, value));
            }),
          ),
        ),
      ),
    );
    fixAll.hidden = !open;
    sort.hidden = !mixed;
  }

  return {
    el: h(
      "div",
      {},
      h(
        "section",
        { class: "block" },
        h("h3", { class: "block__title" }, "Make a palette"),
        h("p", { class: "block__note" }, "From one brand color to eight series colors, card, and text, for dark and light at once."),
        h("div", { class: "maker" }, brand, brandText, h("div", { class: "select" }, harmony)),
        dial("Vivid", "vivid", 1.6),
        dial("Light and dark steps", "spread", 1.5),
        dial("Tint of card and text", "tint", 1),
        surprise,
      ),
      h("section", { class: "block" }, h("h3", { class: "block__title" }, "Series"), h("p", { class: "block__note" }, "Color and contrast on the card. Click one to change or move it."), h("div", { class: "series" }, ...chips.map(({ chip }) => chip))),
      h("section", { class: "block" }, h("h3", { class: "block__title" }, "Can people read it?"), checks, h("div", { class: "checks__do" }, fixAll, sort)),
    ),
    sync,
  };
}
