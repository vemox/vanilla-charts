import { h } from "../../docs-kit/dom.js";
import type { CheckRow, Scheme } from "../../docs-kit/plugin.js";
import { select, slider, textField } from "../controls.ts";
import { apart, distances, HARMONIES, simulate, VISIONS } from "./data-colours.ts";
import { ADAPTER } from "./palette.ts";
import { cardOf, chartValues, NAMES, partOf, RANGES, seriesOf, withPart, withSetting } from "./part.ts";
import { BY_NAME, GROUPS, settingsOf, type Setting } from "./settings.ts";
import type { BuiltTheme, Read, Share, ThemeState } from "./types.ts";

interface ColourField {
  root: HTMLElement;
  update(next: { value?: string | null; inherited: string | null }): void;
}
interface ColourFieldOptions {
  label: string;
  note: string;
  value?: string | null;
  inherited: string | null;
  ground: () => string;
  start?: () => string;
  onInput(value: string): void;
  onClear(): void;
}
interface Drawing {
  store: { readonly state: ThemeState; set(next: ThemeState, key?: string): void };
  scheme(): Scheme;
  resolve: Read;
  part(title: string, ...body: unknown[]): Node;
  note(text: string): Node;
}
interface PanelContext extends Drawing {
  live: (() => void)[];
  colourField(options: ColourFieldOptions): ColourField;
  valueOf(built: BuiltTheme, name: string, scheme?: Scheme): string;
  build(state: ThemeState): BuiltTheme;
}
interface CheckContext extends Drawing {
  built: BuiltTheme;
  rows: CheckRow[];
  table(rows: CheckRow[], title: string): Node;
}

const MEANING = ["good", "bad", "heat-low", "heat-mid", "heat-high"];
const chartGroups = GROUPS.filter(({ id }) => id !== "start" && id !== "palette");
const tabOf = (id: string) => `chart-${id === "colors" ? "surface" : id}`;
const visionLabel = (id: string) => VISIONS.find((vision) => vision.id === id)?.label ?? "";

export const TABS: { group: string; items: [string, string][] }[] = [
  {
    group: "Charts",
    items: [
      ["data", "Data colours"],
      ...chartGroups.map(({ id, name }): [string, string] => [tabOf(id), id === "colors" ? "Surface" : name]),
    ],
  },
];

export function panels(context: PanelContext): Record<string, () => Node[]> {
  const { store, scheme, resolve, live, part, note, colourField, valueOf, build } = context;

  const values = () => {
    const built = build(store.state);
    return { built, own: chartValues(store.state, built) };
  };
  const card = () => {
    const { built, own } = values();
    return resolve(cardOf(own, built, scheme()));
  };

  const ownValue = (one: Setting) => partOf(store.state)[one.kind === "color" ? scheme() : "all"][one.name] ?? "";
  const setValue = (one: Setting, value: string) => store.set(withSetting(store.state, one.name, value, scheme()), one.name);

  function colourSetting(one: Setting): Node {
    const inherited = () => {
      const { built, own } = values();
      const source = ADAPTER[`--charts-${one.name}`];
      const value = own[scheme()][one.name] ?? (source ? valueOf(built, source, scheme()) : null);
      return value ? resolve(value) : null;
    };
    const field = colourField({
      label: one.label,
      note: "yours",
      value: ownValue(one) || null,
      inherited: inherited(),
      start: () => resolve(valueOf(values().built, "--vui-foreground", scheme())),
      ground: card,
      onInput: (value) => setValue(one, value),
      onClear: () => setValue(one, ""),
    });
    live.push(() => field.update({ value: ownValue(one) || null, inherited: inherited() }));
    return field.root;
  }

  function control(one: Setting): Node | Node[] {
    const own = ownValue(one);
    switch (one.kind) {
      case "color":
        return colourSetting(one);
      case "number": {
        const value = parseFloat(own);
        return slider({
          label: one.label,
          min: one.min,
          max: one.max,
          step: one.step,
          value: Number.isFinite(value) ? value : one.usual,
          format: (next) => `${next}${one.unit ? ` ${one.unit}` : ""}`,
          onInput: (next) => setValue(one, next === one.usual ? "" : `${next}${one.unit}`),
        });
      }
      case "choice": {
        const free = own && !one.options.some(([value]) => value === own);
        const options = one.options.map(([id, label]) => ({ id, label }));
        const list = select({
          label: one.label,
          value: own || one.usual,
          options: free ? [...options, { id: own, label: own }] : options,
          onChange: (value) => setValue(one, value === one.usual ? "" : value),
        });
        if (!one.free) return list;
        const field = textField({ label: one.free, value: free ? own : "", onChange: (value) => setValue(one, value) });
        return h("div", { class: "chart-choice" }, list, field);
      }
      case "box":
        return textField({
          label: `${one.label}: ${one.sides.join(", ").toLowerCase()}`,
          placeholder: one.usual,
          value: own,
          onChange: (value) => setValue(one, value),
        });
    }
  }

  const setting = (one: Setting) => h("div", {}, control(one), one.note ? note(one.note) : null);

  function share(key: Share, label: string): Node {
    const [min, max, step] = RANGES[key];
    return slider({
      label,
      min,
      max,
      step,
      value: partOf(store.state)[key],
      format: (value) => `${value} %`,
      onInput: (value) => store.set(withPart(store.state, { [key]: value }), key),
    });
  }

  function series(name: string, i: number): Node {
    const own = () => partOf(store.state)[scheme()][name];
    const all = () => seriesOf(values().own, scheme()).map(resolve);
    const field = colourField({
      label: `Series ${i + 1}`,
      note: "yours",
      value: own(),
      inherited: all()[i],
      ground: card,
      onInput: (value) => store.set(withSetting(store.state, name, value, scheme()), name),
      onClear: () => store.set(withSetting(store.state, name, null, scheme())),
    });
    const warning = h("p", { class: "st-wrong" });
    const warn = () => {
      const colours = all();
      const near = i > 0 ? apart(colours[i - 1], colours[i]) : null;
      warning.textContent = near && near.gap < 1 ? `Too close to series ${i} for: ${visionLabel(near.vision).toLowerCase()}.` : "";
    };
    warn();
    live.push(() => {
      field.update({ value: own(), inherited: all()[i] });
      warn();
    });
    return h("div", {}, field.root, warning);
  }

  const dataPanel = () => [
    part(
      "From the main colour",
      select({
        label: "Harmony",
        value: partOf(store.state).harmony,
        options: HARMONIES,
        onChange: (harmony) => store.set(withPart(store.state, { harmony })),
      }),
      share("vivid", "Vividness"),
      share("spread", "Lightness spread"),
      share("ground", "Card tint"),
    ),
    part(`Series, in ${scheme()}`, NAMES.map(series)),
    part(
      "Meaning and heat",
      MEANING.map((name) => setting(BY_NAME.get(name)!)),
    ),
  ];

  const groupPanel =
    ({ id, name, note: text }: (typeof GROUPS)[number]) =>
    () => {
      const list = settingsOf(id).filter((one) => !MEANING.includes(one.name));
      const rare = list.filter((one) => one.extra);
      const blocks: { title: string; items: Setting[] }[] = [];
      for (const one of list.filter((item) => !item.extra)) {
        if (one.part || !blocks.length) blocks.push({ title: one.part ?? name, items: [] });
        blocks.at(-1)?.items.push(one);
      }
      return [
        note(text),
        ...blocks.map((block) => part(block.title, block.items.map(setting))),
        ...(rare.length ? [h("details", { class: "st-group" }, h("summary", {}, "More"), rare.map(setting))] : []),
      ];
    };

  return { data: dataPanel, ...Object.fromEntries(chartGroups.map((group) => [tabOf(group.id), groupPanel(group)])) };
}

export function checks({ store, scheme, resolve, part, note, built, table, rows }: CheckContext): Node[] {
  const colours = seriesOf(chartValues(store.state, built), scheme()).map(resolve);
  const swatch = (background: string) => h("span", { class: "dk-swatch", style: { background } });
  const visions = VISIONS.map(({ id, label, least }) => {
    const closest = Math.min(...colours.slice(1).map((colour, i) => distances(colours[i], colour)[id]));
    return h(
      "tr",
      {},
      h("th", { scope: "row" }, label),
      h(
        "td",
        {},
        h(
          "span",
          { class: "dk-swatches" },
          colours.map((colour) => swatch(simulate(colour, id))),
        ),
      ),
      h("td", {}, `${closest.toFixed(0)} of ${least}`),
    );
  });
  const heads = ["Vision", "Series 1 to 8", "Closest pair"].map((text) => h("th", { scope: "col" }, text));
  return [
    part(
      "Series as others see them",
      h("table", { class: "dk-table st-table" }, h("thead", {}, h("tr", {}, heads)), h("tbody", {}, visions)),
      note("Distance between neighbours. Below the second number they look alike."),
    ),
    part(
      "Chart series",
      table(
        rows.filter((one) => one.kind === "line"),
        "Contrast",
      ),
      table(
        rows.filter((one) => one.kind === "vision"),
        "Distance",
      ),
    ),
  ];
}
