import { Engine } from "@vemox/vanilla-charts";
import "./components/app-icon.js";
import { codeBlock, copyText } from "./lib/code.js";
import { find, h, icon } from "./lib/dom.js";
import { fillFacts } from "./lib/facts.js";
import { currentTheme, mountTheme } from "./lib/theme.js";
import { control, type Context, type Control } from "./studio/controls.js";
import { fromText, MODES, toCode, toCss, toJson, type CssOptions, type Mode } from "./studio/output.js";
import { palettePanel, startPanel, type Panel } from "./studio/panels.js";
import { Picker } from "./studio/picker.js";
import { Probe } from "./studio/probe.js";
import { GROUPS, SETTINGS, settingsOf, type GroupId, type Setting } from "./studio/settings.js";
import { PARTS, Stage } from "./studio/stage.js";
import { decode, empty, encode, Store, type Scheme } from "./studio/state.js";

fillFacts();
mountTheme();
Engine.init();

const LINK = "#style=";
const linked = location.hash.startsWith(LINK) ? decode(location.hash.slice(LINK.length)) : null;
const store = new Store(linked ?? Store.draft() ?? empty(), currentTheme() === "light" ? "light" : "dark");
const probes: Record<Scheme, Probe> = { dark: new Probe("dark"), light: new Probe("light") };
const plain: Record<Scheme, Probe> = { dark: new Probe("dark"), light: new Probe("light") };
const picker = new Picker();

const context: Context = {
  store,
  picker,
  shown: (name) => probes[store.scheme].color(name),
  swatches: () => [
    ...Array.from({ length: 8 }, (_, i) => context.shown(`series-${i + 1}`)),
    ...["background", "foreground", "muted-color", "primary", "good", "bad"].map((name) => context.shown(name)),
  ],
};
const measure = () => {
  for (const scheme of ["dark", "light"] as const) probes[scheme].apply(store.vars(scheme));
};
measure();

const toast = find("[data-toast]");
let toastTimer = 0;
function say(text: string): void {
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toast.hidden = true), 2400);
}

// ---------------------------------------------------------------- settings

type View = GroupId | "changed";
const rail = find("[data-rail]");
const body = find("[data-panel-body]");
const title = find("[data-panel-title]");
const note = find("[data-panel-note]");
const search = find<HTMLInputElement>("[data-find]");
const switches = find("[data-scheme-switch]");
let view: View = "start";
let controls: Control[] = [];
let panel: Panel | null = null;

const stage = new Stage(store, ({ group, names, label }) => {
  open(group);
  reveal(names);
  say(`${label}: found in ${GROUPS.find(({ id }) => id === group)?.name}`);
});

/** Settings under their headings. Rare ones are behind a button. */
function sheet(settings: readonly Setting[], headings: "part" | "group"): HTMLElement[] {
  const blocks: HTMLElement[] = [];
  let block: HTMLElement | null = null;
  const add = (setting: Setting, into: HTMLElement) => {
    const made = control(setting, context);
    controls.push(made);
    into.append(made.el);
  };
  const start = (name: string, part?: string) => {
    block = h("section", { class: "block", "data-part": part ?? null }, name && h("h3", { class: "block__title" }, name));
    blocks.push(block);
    return block;
  };
  let last = "";
  for (const setting of settings.filter(({ extra }) => headings === "group" || !extra)) {
    const name = headings === "group" ? (GROUPS.find(({ id }) => id === setting.group)?.name ?? "") : (setting.part ?? "");
    if (!block || (name && name !== last)) start(name, setting.part);
    last = name || last;
    add(setting, block as unknown as HTMLElement);
  }
  const extra = headings === "part" ? settings.filter((setting) => setting.extra) : [];
  if (extra.length > 0) {
    const more = h("details", { class: "block more" }, h("summary", { class: "more__summary" }, `${extra.length} more, rarely needed`, icon("down")));
    // An own value must not hide in a closed box.
    more.open = extra.some(({ name }) => store.get(name) !== "");
    for (const setting of extra) add(setting, more);
    blocks.push(more);
  }
  return blocks;
}

function draw(): void {
  controls = [];
  panel = null;
  const query = search.value.trim().toLowerCase();
  const nodes: HTMLElement[] = [];
  if (query) {
    const words = query.split(/\s+/);
    const found = SETTINGS.filter((setting) => {
      const group = GROUPS.find(({ id }) => id === setting.group)?.name ?? "";
      const text = `${setting.label} ${setting.note} ${setting.name} ${setting.part ?? ""} ${group}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
    title.textContent = "Search";
    note.textContent = found.length === 0 ? `Nothing matches “${search.value.trim()}”. Try “corner”, “dash”, or “tooltip”.` : `${found.length} of ${SETTINGS.length} settings`;
    nodes.push(...sheet(found, "group"));
  } else if (view === "changed") {
    const names = new Set(store.changed());
    const own = SETTINGS.filter(({ name }) => names.has(name));
    title.textContent = "Changed";
    note.textContent = own.length === 0 ? "Nothing yet. Pick a preset, or change any setting." : "Everything this style sets, shared values and the colors of this theme.";
    nodes.push(...sheet(own, "group"));
  } else {
    const group = GROUPS.find(({ id }) => id === view);
    title.textContent = group?.name ?? "";
    note.textContent = group?.note ?? "";
    if (view === "start") panel = startPanel(context, plain, open);
    if (view === "palette") panel = palettePanel(context, probes);
    if (panel) nodes.push(panel.el);
    // The series have their own fields in the palette panel. Only the gradient ends are left.
    nodes.push(...sheet(settingsOf(view).filter(({ name }) => !/^series-\d$/.test(name)), "part"));
  }
  body.replaceChildren(...nodes);
  panel?.sync();
}

function open(next: View): void {
  search.value = "";
  view = next;
  draw();
  body.scrollTop = 0;
  if (next !== "changed") stage.show(next);
  marks();
}

/** Bring settings into view and mark them for a moment. */
function reveal(names: readonly string[]): void {
  const rows = names.flatMap((name) => body.querySelector<HTMLElement>(`[data-name="${name}"]`) ?? []);
  rows[0]?.closest("details")?.setAttribute("open", "");
  rows[0]?.scrollIntoView({ block: "center", behavior: "instant" });
  for (const row of rows) {
    row.setAttribute("data-found", "");
    setTimeout(() => row.removeAttribute("data-found"), 1800);
  }
}

const railItems = [...GROUPS.map(({ id, name }) => ({ id: id as View, name })), { id: "changed" as View, name: "Changed" }].map(({ id, name }) => {
  const count = h("span", { class: "rail__count" });
  const button = h("button", { class: "rail__item", type: "button", onclick: () => open(id) }, name, count);
  return { id, button, count };
});
rail.append(...railItems.map(({ button }) => button));

/** Counters, buttons, and which group is open. */
function marks(): void {
  const names = new Set(store.changed());
  for (const { id, button, count } of railItems) {
    const own = id === "changed" ? names.size : id === "start" ? 0 : settingsOf(id).filter(({ name }) => names.has(name)).length;
    count.textContent = own > 0 ? String(own) : "";
    count.setAttribute("aria-label", own > 0 ? `${own} changed` : "");
    if (id === view && !search.value) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
  undo.disabled = !store.canUndo;
  redo.disabled = !store.canRedo;
  reset.disabled = store.changed(true).length === 0;
  if (document.activeElement !== nameField) nameField.value = store.style.name;
  for (const input of switches.querySelectorAll("input")) input.checked = input.value === store.scheme;
}

search.addEventListener("input", () => {
  draw();
  marks();
});
switches.addEventListener("change", (event) => store.look((event.target as HTMLInputElement).value as Scheme));
// Typed text that was not taken goes away when the field is left.
body.addEventListener("focusout", () => requestAnimationFrame(() => controls.forEach((one) => one.sync())));
body.addEventListener("pointerover", (event) => {
  const part = (event.target as Element).closest?.<HTMLElement>("[data-part]")?.dataset.part ?? "";
  stage.point(view === "card" || view === "zoom" ? (PARTS[part] ?? null) : null);
});
body.addEventListener("pointerleave", () => stage.point(null));

// ---------------------------------------------------------------- top row

const nameField = find<HTMLInputElement>("[data-name-field]");
const undo = find<HTMLButtonElement>("[data-undo]");
const redo = find<HTMLButtonElement>("[data-redo]");
const reset = find<HTMLButtonElement>("[data-reset-all]");
const compare = find("[data-compare]");

nameField.addEventListener("input", () => store.rename(nameField.value));
nameField.addEventListener("keydown", (event) => event.key === "Enter" && nameField.blur());
nameField.addEventListener("blur", () => {
  if (!nameField.value.trim()) store.rename("My style");
  marks();
});
undo.addEventListener("click", () => store.undo());
redo.addEventListener("click", () => store.redo());
reset.addEventListener("click", () => {
  store.replace(empty());
  say("Back to the library default. Undo brings your style back.");
});
compare.addEventListener("click", () => {
  const on = compare.getAttribute("aria-pressed") !== "true";
  compare.setAttribute("aria-pressed", String(on));
  stage.compare(on);
  if (on) say("The preview shows the library default");
  else toast.hidden = true;
});
function save(): void {
  if (store.style.name === "Library default") {
    nameField.focus();
    nameField.select();
    say("Give your style a name first");
    return;
  }
  say(store.save() ? `Saved “${store.style.name}” in this browser` : "This browser blocks storage. Download the JSON instead");
  if (view === "start") panel?.sync();
}
find("[data-save]").addEventListener("click", save);
find("[data-share]").addEventListener("click", async () => {
  const url = `${location.href.split("#")[0]}${LINK}${encode(store.style)}`;
  say((await copyText(url)) ? "Link copied. It holds the whole style" : "Could not copy the link");
});

document.addEventListener("keydown", (event) => {
  const typing = (event.target as Element).matches?.("input:not([type=range]):not([type=radio]), textarea, select");
  const command = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();
  if (command && key === "s") {
    event.preventDefault();
    save();
  } else if (command && (key === "z" || key === "y") && !typing) {
    event.preventDefault();
    if (key === "y" || event.shiftKey) store.redo();
    else store.undo();
  } else if (event.key === "/" && !typing && !command) {
    event.preventDefault();
    search.focus();
  }
});

// ---------------------------------------------------------------- output

const output = find("[data-output]");
const outputToggle = find("[data-output-toggle]");
const options: CssOptions = { selector: ".charts", mode: "system", notes: true };
const TABS = [
  { name: "CSS", file: "charts.css", type: "text/css", lang: "css", make: () => toCss(store.style, options) },
  { name: "Page code", file: "charts.ts", type: "text/plain", lang: "ts", make: () => toCode(options) },
  { name: "JSON", file: "style.json", type: "application/json", lang: "json", make: () => toJson(store.style) },
] as const;
let tab: (typeof TABS)[number] = TABS[0];
const code = codeBlock("", "css", "Copy");
const tabs = TABS.map((item) =>
  h("button", { class: "output__tab", type: "button", role: "tab", onclick: () => ((tab = item), write()) }, item.name),
);
const selector = h("input", { class: "input", type: "text", value: options.selector, spellcheck: "false", autocomplete: "off" });
selector.addEventListener("input", () => {
  options.selector = selector.value.replace(/[{};<>]/g, "");
  write();
});
const mode = h("select", { class: "select__input" }, ...MODES.map(([value, label]) => h("option", { value }, label)));
mode.addEventListener("change", () => {
  options.mode = mode.value as Mode;
  write();
});
const notes = h("input", { type: "checkbox", checked: true });
notes.addEventListener("change", () => {
  options.notes = notes.checked;
  write();
});
const copyAll = h("button", { class: "btn", "data-variant": "solid", type: "button" }, icon("copy"), "Copy");
copyAll.addEventListener("click", async () => say((await copyText(tab.make())) ? `${tab.name} copied` : "Could not copy"));
const download = h("button", { class: "btn", type: "button" }, icon("download"), "Download");
download.addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([`${tab.make()}\n`], { type: tab.type }));
  const link = h("a", { href: url, download: tab.file });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
output.append(
  h("div", { class: "output__head" }, h("div", { class: "output__tabs", role: "tablist", "aria-label": "Format" }, ...tabs), h("button", { class: "btn", "data-shape": "icon", type: "button", "aria-label": "Close", onclick: () => showOutput(false) }, icon("close"))),
  h(
    "div",
    { class: "output__options" },
    h("label", { class: "output__option" }, h("span", {}, "Selector"), selector),
    h("label", { class: "output__option" }, h("span", {}, "Dark and light"), h("div", { class: "select" }, mode)),
    h("label", { class: "output__check" }, notes, "Group headings as comments"),
  ),
  code.el,
  h("div", { class: "output__foot" }, copyAll, download, h("span", { class: "output__size", "data-output-size": true })),
);
const size = find("[data-output-size]", output);

function write(): void {
  if (output.hidden) return;
  const text = tab.make();
  code.set(text, tab.lang);
  tabs.forEach((button, i) => button.setAttribute("aria-selected", String(TABS[i] === tab)));
  find(".output__options", output).hidden = tab.name === "JSON";
  const count = store.changed(true).length;
  size.textContent = `${new Set(store.changed(true)).size} of ${SETTINGS.length} variables, ${count === 0 ? 0 : (new Blob([text]).size / 1024).toFixed(1)} kB`;
}
function showOutput(on: boolean): void {
  output.hidden = !on;
  outputToggle.setAttribute("aria-expanded", String(on));
  write();
  if (!on) outputToggle.focus();
}
outputToggle.addEventListener("click", () => showOutput(output.hidden));

// ---------------------------------------------------------------- import

const dialog = find<HTMLDialogElement>("[data-import-dialog]");
const text = h("textarea", { class: "import__text", rows: "12", spellcheck: "false", placeholder: ".charts {\n  --charts-series-1: #2fbfb3;\n  --charts-line-width: 2px;\n}", "aria-label": "CSS or JSON" });
const result = h("p", { class: "import__result", role: "status" });
const file = h("input", { class: "sr-only", type: "file", accept: ".css,.json,.txt", "aria-label": "Choose a file", tabindex: "-1" });
const accept = h("button", { class: "btn", "data-variant": "solid", type: "button" }, "Import");
const check = () => {
  result.removeAttribute("data-bad");
  accept.disabled = true;
  if (!text.value.trim()) {
    result.textContent = "Rules with “light” or “dark” in their selector go to that theme. Everything else goes to both.";
    return null;
  }
  try {
    const found = fromText(text.value);
    accept.disabled = found.used === 0;
    result.toggleAttribute("data-bad", found.used === 0);
    const refused = found.refused.length > 0 ? ` Not taken: ${found.refused.slice(0, 4).join(", ")}${found.refused.length > 4 ? " and more" : ""}.` : "";
    result.textContent = (found.used === 0 ? "No --charts-* variable in this text." : `${found.used} values found.`) + refused;
    return found;
  } catch {
    result.setAttribute("data-bad", "");
    result.textContent = "This is not valid JSON.";
    return null;
  }
};
text.addEventListener("input", check);
const load = async (from: File | undefined) => {
  if (!from) return;
  text.value = await from.text();
  check();
};
file.addEventListener("change", () => void load(file.files?.[0]));
dialog.addEventListener("dragover", (event) => event.preventDefault());
dialog.addEventListener("drop", (event) => {
  event.preventDefault();
  void load(event.dataTransfer?.files[0]);
});
accept.addEventListener("click", () => {
  const found = check();
  if (!found) return;
  store.replace(found.style);
  dialog.close();
  say(`${found.used} values imported`);
});
dialog.append(
  h("div", { class: "import__head" }, h("h2", { class: "import__title", id: "import-title" }, "Import a style"), h("button", { class: "btn", "data-shape": "icon", type: "button", "aria-label": "Close", onclick: () => dialog.close() }, icon("close"))),
  h("p", { class: "import__note" }, "Paste your CSS or the JSON of this page, or drop a file here."),
  text,
  result,
  h("div", { class: "import__foot" }, h("button", { class: "btn", type: "button", onclick: () => file.click() }, icon("upload"), "Choose a file"), file, accept),
);
dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());
find("[data-import]").addEventListener("click", () => {
  text.value = "";
  check();
  dialog.showModal();
  text.focus();
});

// ---------------------------------------------------------------- keep in step

let before = store.scheme;
let frame = 0;
store.listen(() => {
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    measure();
    const names = new Set(store.changed());
    // The list of changes gains and loses rows, but not while someone works in it.
    const stale = view === "changed" && !search.value && (names.size !== controls.length || before !== store.scheme);
    if (stale && !body.contains(document.activeElement)) draw();
    before = store.scheme;
    for (const one of controls) one.sync();
    panel?.sync();
    marks();
    write();
  });
});
addEventListener("hashchange", () => {
  if (!location.hash.startsWith(LINK)) return;
  const style = decode(location.hash.slice(LINK.length));
  if (style) store.replace(style);
});
if (linked) {
  // The link has done its work. Later edits would no longer match it.
  history.replaceState(null, "", location.pathname + location.search);
  say(`Opened “${linked.name}”`);
}
draw();
marks();
if (matchMedia("(width >= 105rem)").matches) showOutput(true);
