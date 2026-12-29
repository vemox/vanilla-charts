/** Everything the studio can change, in the order it shows it. One entry for each `--charts-*` variable. */

export type GroupId = "start" | "palette" | "colors" | "lines" | "marks" | "text" | "card" | "hover" | "tooltip" | "zoom" | "motion";

interface Base {
  /** Without `--charts-`. */
  name: string;
  label: string;
  /** What it reaches, in a few words. */
  note: string;
  group: GroupId;
  /** Heading above the setting, when it starts a new part of the group. */
  part?: string;
  /** Rarely needed. Shown behind "More". */
  extra?: boolean;
}

export interface ColorSetting extends Base {
  kind: "color";
}
export interface NumberSetting extends Base {
  kind: "number";
  usual: number;
  min: number;
  max: number;
  step: number;
  unit: "px" | "rem" | "em" | "ms" | "%" | "";
  /** The chart decides until a value is set. */
  auto?: string;
}
export interface ChoiceSetting extends Base {
  kind: "choice";
  usual: string;
  options: readonly (readonly [value: string, label: string])[];
  /** Any other CSS value is fine too. The text asks for it. */
  free?: string;
}
export interface BoxSetting extends Base {
  kind: "box";
  usual: string;
  /** Labels of the numbers: four sides, or row and column gap. */
  sides: readonly string[];
}
export type Setting = ColorSetting | NumberSetting | ChoiceSetting | BoxSetting;

export interface Group {
  id: GroupId;
  name: string;
  note: string;
  /** Charts that show what the group changes. */
  charts: readonly string[];
}

export const GROUPS: readonly Group[] = [
  {
    id: "start",
    name: "Start",
    note: "Presets, your saved styles, and a map of everything below",
    charts: ["line", "grouped", "donut", "candle", "heatmap", "area", "sankey", "radar"],
  },
  {
    id: "palette",
    name: "Palette",
    note: "Eight series colors, made from one brand color or picked by hand, with a contrast check",
    charts: ["stacked", "line", "donut", "treemap", "streamgraph", "sankey", "bumpchart", "sunburst"],
  },
  {
    id: "colors",
    name: "Colors",
    note: "Card, text, grid, gains and losses, heatmaps",
    charts: ["line", "candle", "heatmap", "gauge", "controlchart", "calendarheatmap", "progressbars", "waterfall"],
  },
  {
    id: "lines",
    name: "Lines",
    note: "Width and dashes of every kind of line",
    charts: ["line", "boxplot", "paretochart", "radar", "bullet", "venn", "nodegraph", "candle"],
  },
  {
    id: "marks",
    name: "Marks",
    note: "Dots, bars, candles, cells, rings, and fills",
    charts: ["grouped", "line", "heatmap", "donut", "candle", "stackedarea", "treemap", "lollipop"],
  },
  {
    id: "text",
    name: "Text",
    note: "Font, size, and weight on the canvas",
    charts: ["hbar", "treemap", "gauge", "line", "sankey", "tablechart"],
  },
  {
    id: "card",
    name: "Card",
    note: "Frame, header, plot, legend, and statistics around the canvas",
    charts: ["line", "grouped", "donut", "area"],
  },
  {
    id: "hover",
    name: "Hover",
    note: "What happens under the pointer, and the keyboard focus",
    charts: ["line", "grouped", "heatmap", "donut", "scatter", "hexbin"],
  },
  { id: "tooltip", name: "Tooltip", note: "Surface, text, and size of the tooltip", charts: ["line", "grouped", "donut", "candle"] },
  { id: "zoom", name: "Zoom", note: "Overview strip, its window, and the buttons", charts: ["area", "candle", "gradbar", "line"] },
  {
    id: "motion",
    name: "Motion",
    note: "How charts enter, change, and react",
    charts: ["grouped", "line", "donut", "scatter", "gauge", "candle"],
  },
];

type Rest<T extends Setting> = Omit<T, "kind" | "group" | "name" | "label" | "note">;
type More = Pick<Base, "part" | "extra">;

const list: Setting[] = [];
let group: GroupId = "start";

const color = (name: string, label: string, note: string, more: More = {}) =>
  void list.push({ kind: "color", group, name, label, note, ...more });
const number = (name: string, label: string, note: string, rest: Rest<NumberSetting>) =>
  void list.push({ kind: "number", group, name, label, note, ...rest });
const px = (name: string, label: string, note: string, usual: number, max: number, more: Partial<Rest<NumberSetting>> = {}) =>
  number(name, label, note, { usual, min: 0, max, step: 1, unit: "px", ...more });
const choice = (name: string, label: string, note: string, rest: Rest<ChoiceSetting>) =>
  void list.push({ kind: "choice", group, name, label, note, ...rest });
const box = (name: string, label: string, note: string, usual: string, sides: readonly string[], more: More = {}) =>
  void list.push({ kind: "box", group, name, label, note, usual, sides, ...more });

const SIDES = ["Top", "Right", "Bottom", "Left"];
const DASHES = [
  ["none", "Solid"],
  ["1 3", "Dotted"],
  ["4 3", "Dashed"],
  ["8 4", "Long"],
] as const;
const SHADOWS = [
  ["none", "None"],
  ["0 1px 2px rgba(0, 0, 0, 0.16)", "Small"],
  ["0 4px 12px rgba(0, 0, 0, 0.18)", "Medium"],
  ["0 12px 28px rgba(0, 0, 0, 0.35)", "Large"],
  ["4px 4px 0 rgba(0, 0, 0, 0.9)", "Hard"],
] as const;
const FONTS = [
  ["", "Library default"],
  ["system-ui, sans-serif", "System"],
  ['"Instrument Sans", sans-serif', "Instrument Sans"],
  ['"IBM Plex Mono", monospace', "IBM Plex Mono"],
  ["Georgia, serif", "Georgia"],
  ['"Helvetica Neue", Arial, sans-serif', "Helvetica"],
  ["Verdana, sans-serif", "Verdana"],
] as const;

group = "palette";
for (let i = 1; i <= 8; i++)
  color(`series-${i}`, `Series ${i}`, i === 1 ? "First series, and charts with only one" : "", i === 1 ? { part: "Series" } : {});
for (let i = 1; i <= 8; i++)
  color(`series-${i}-end`, `Series ${i}, end`, "Second color of a gradient", {
    extra: true,
    ...(i === 1 ? { part: "Gradient ends" } : {}),
  });

group = "colors";
color("background", "Card", "Behind the chart", { part: "Surface" });
color("foreground", "Text", "Title and numbers. Grid and track follow it");
color("muted-color", "Quiet text", "Axis labels and legend");
color("primary", "Accent", "Status chip, focus ring, zoom, tooltip title");
color("border-color", "Border", "Frame of the card and lines inside it");
color("grid-color", "Grid", "Grid lines and rings", { part: "Lines on the canvas" });
color("grid-strong", "Zero line", "Zero lines, frames, and dividers");
color("axis-color", "Axis", "Axis lines, leader lines, node links");
color("good", "Gain", "Up, win, OK, and calendar heatmaps", { part: "Meaning" });
color("bad", "Loss", "Down, loss, failure, and control limits");
color("track-color", "Track", "Unfilled part of rings, bars, and cells");
color("heat-low", "Lowest", "Start of the heatmap scale", { part: "Heatmap" });
color("heat-mid", "Middle", "Middle of the scale");
color("heat-high", "Highest", "End of the scale");
color("faint-color", "Empty state", "“No data” and other faint text", { part: "Special cases", extra: true });
color("marker", "Gaps", "Gaps and dot rims. Needed when the card is transparent", { extra: true });
color("text-color", "Text, fallback", "Used only when Text is not set", { extra: true });
color("secondary", "Series 2, fallback", "Used only when series 2 is not set", { extra: true });

group = "lines";
number("line-width", "Series", "Lines, edges of areas, steps", { usual: 1, min: 0, max: 8, step: 0.5, unit: "px", part: "Width" });
px("rule-width", "Wicks and stems", "Wicks, whiskers, connectors, target lines", 1, 8);
px("axis-width", "Zero lines", "Zero lines and frames", 1, 8);
px("grid-width", "Grid", "Grid lines and rings", 1, 8);
px("outline-width", "Outlines", "Bubbles, sets, hovered cells", 1, 8);
px("target-width", "Targets", "Target of a bullet, median of a box", 2, 12);
number("ring-width", "Dot rims", "Rim in the card color around a dot", { usual: 1.5, min: 0, max: 8, step: 0.5, unit: "px" });
px("halo-width", "Text halo", "Outline around text that stands on marks", 4, 12);
choice("grid-dash", "Grid", "", { usual: "none", options: DASHES, free: "Own pattern, such as 2 4", part: "Dashes" });
choice("reference-dash", "Targets and limits", "", { usual: "4 3", options: DASHES, free: "Own pattern, such as 2 4" });

group = "marks";
number("point-radius", "Dots", "Dots on lines. 0 hides them", { usual: 3, min: 0, max: 16, step: 0.5, unit: "px", part: "Dots and fills" });
number("fill-opacity", "Fills", "Strength of translucent areas", { usual: 1, min: 0, max: 3, step: 0.05, unit: "" });
number("band-opacity", "Range band", "Lowest to highest row of a pixel, on very long series", {
  usual: 0.35,
  min: 0,
  max: 1,
  step: 0.05,
  unit: "",
});
px("bar-radius", "Corners", "A thin bar gets less", 4, 24, { part: "Bars" });
number("bar-ratio", "Width in the slot", "Share of its slot that a bar fills", {
  usual: 0.7,
  min: 0.1,
  max: 1,
  step: 0.02,
  unit: "",
  auto: "Per chart",
});
px("bar-max-width", "Widest bar", "", 56, 200, { min: 4 });
px("candle-max-width", "Widest candle", "", 24, 80, { min: 2, part: "Candles" });
px("gap", "Gap", "Between cells, tiles, and ring segments", 2, 12, { part: "Cells and rings" });
px("cell-radius", "Cell corners", "Heatmap cells and tiles", 4, 24, { auto: "By size" });
number("donut-thickness", "Ring width", "Donut and gauge, as a share of the radius", {
  usual: 0.36,
  min: 0.04,
  max: 1,
  step: 0.02,
  unit: "",
  auto: "Per chart",
});

group = "text";
choice("font-family", "Font", "Card, canvas, and tooltip", { usual: "", options: FONTS, free: "Own font stack" });
px("font-size", "Size", "Canvas text. Headline numbers scale with it", 11, 20, { min: 8 });
number("font-weight", "Weight", "Canvas text", { usual: 400, min: 100, max: 900, step: 50, unit: "" });

group = "card";
px("border-radius", "Corners", "", 14, 40, { part: "Frame" });
px("border-width", "Border", "", 1, 8);
choice("shadow", "Shadow", "", { usual: "none", options: SHADOWS, free: "Own box-shadow" });
number("title-size", "Title size", "", { usual: 0.92, min: 0.6, max: 2.4, step: 0.02, unit: "rem", part: "Header" });
number("title-weight", "Title weight", "", { usual: 600, min: 100, max: 900, step: 50, unit: "" });
number("title-spacing", "Letter spacing", "", { usual: -0.01, min: -0.08, max: 0.3, step: 0.01, unit: "em" });
color("title-color", "Title color", "Follows Text");
color("header-background", "Header background", "");
box("header-padding", "Header padding", "", "12px 14px 10px", SIDES);
px("header-border-width", "Line below the header", "Also above the statistics", 1, 8);
px("plot-height", "Height", "230px below a width of 640px", 270, 640, { min: 80, part: "Plot" });
box("plot-padding", "Padding", "", "8px 8px 10px", SIDES);
color("plot-background", "Background", "");
px("mini-height", "Height of mini charts", "For charts with mini: true", 132, 320, { min: 40, extra: true });
choice("legend-align", "Position", "", {
  usual: "center",
  options: [
    ["flex-start", "Left"],
    ["center", "Center"],
    ["flex-end", "Right"],
    ["space-between", "Spread"],
  ],
  part: "Legend",
});
number("legend-size", "Text size", "Also the zoom buttons", { usual: 0.72, min: 0.5, max: 1.4, step: 0.02, unit: "rem" });
color("legend-color", "Text color", "Follows Quiet text");
px("legend-dot-size", "Swatch", "", 8, 24, { min: 2 });
px("legend-dot-radius", "Swatch corners", "", 2, 12);
box("legend-gap", "Gap", "", "6px 16px", ["Rows", "Columns"]);
box("legend-padding", "Padding", "", "0 14px 14px", SIDES);
color("legend-active-color", "Selected name", "Also under the pointer. Follows Text");
color("legend-active-border", "Frame", "Around the selected name. Follows Axis");
px("legend-radius", "Frame corners", "", 5, 16);
number("legend-dim-opacity", "Other swatches", "Opacity while one name is selected", { usual: 0.35, min: 0, max: 1, step: 0.05, unit: "" });
number("stats-size", "Number size", "", { usual: 0.95, min: 0.6, max: 2.4, step: 0.05, unit: "rem", part: "Statistics" });
color("stats-color", "Number color", "Follows Accent");
box("stats-padding", "Padding", "", "10px 8px 12px", SIDES);
color("status-color", "Chip text", "Text from setStatus()", { part: "Status chip", extra: true });
color("status-background", "Chip background", "", { extra: true });

group = "hover";
number("hover-opacity", "Other marks", "Opacity while one is hovered. 1 leaves them alone", {
  usual: 0.4,
  min: 0,
  max: 1,
  step: 0.05,
  unit: "",
  part: "Marks",
});
number("dim-opacity", "Other series", "Opacity while one is selected in the legend", { usual: 0.18, min: 0, max: 1, step: 0.02, unit: "" });
number("hover-radius", "Dot under the pointer", "", { usual: 4.5, min: 0, max: 16, step: 0.5, unit: "px" });
color("highlight-color", "Wash", "Over a hovered row, wedge, or segment");
px("cursor-width", "Width", "Line under the pointer. 0 hides it", 1, 8, { part: "Cursor line" });
choice("cursor-dash", "Dashes", "", { usual: "none", options: DASHES, free: "Own pattern, such as 2 4" });
color("cursor-color", "Color", "Follows Axis");
choice("pointer", "Mouse cursor", "Over the plot", {
  usual: "crosshair",
  options: [
    ["crosshair", "Crosshair"],
    ["default", "Arrow"],
    ["pointer", "Hand"],
    ["none", "Hidden"],
  ],
  part: "Pointer and focus",
});
px("focus-width", "Focus ring", "Seen with the Tab key", 2, 6, { min: 1 });
color("focus-color", "Focus color", "Follows Accent");

group = "tooltip";
color("tooltip-background", "Background", "", { part: "Colors" });
color("tooltip-color", "Text", "");
color("tooltip-title-color", "Title", "Follows Accent, or Text when a background is set");
color("tooltip-border-color", "Border", "Follows Accent");
px("tooltip-radius", "Corners", "", 10, 28, { part: "Shape" });
px("tooltip-border-width", "Border", "", 1, 6);
box("tooltip-padding", "Padding", "", "8px 10px", SIDES);
choice("tooltip-shadow", "Shadow", "", { usual: "0 12px 28px rgba(0, 0, 0, 0.35)", options: SHADOWS, free: "Own box-shadow" });
px("tooltip-min-width", "Least width", "", 110, 320);
px("tooltip-max-width", "Greatest width", "", 260, 520, { min: 100 });
number("tooltip-size", "Text size", "", { usual: 0.78, min: 0.6, max: 1.4, step: 0.02, unit: "rem", part: "Text" });
number("tooltip-title-weight", "Title weight", "", { usual: 650, min: 100, max: 900, step: 50, unit: "" });
choice("tooltip-font-family", "Font", "Follows the chart", {
  usual: "",
  options: [["", "Same as the chart"], ...FONTS.slice(1)],
  free: "Own font stack",
});
px("tooltip-dot-size", "Swatch", "", 7, 20);
number("tooltip-dot-radius", "Swatch corners", "", { usual: 50, min: 0, max: 50, step: 5, unit: "%" });
number("tooltip-layer", "Layer", "z-index", { usual: 80, min: 0, max: 9999, step: 1, unit: "", extra: true });

group = "zoom";
px("zoom-height", "Height", "44px on touch screens", 32, 120, { min: 16, part: "Overview strip" });
color("zoom-background", "Background", "");
color("zoom-line-color", "Line", "Follows the series");
number("zoom-strip-opacity", "Line opacity", "", { usual: 0.7, min: 0, max: 1, step: 0.05, unit: "" });
color("zoom-border-color", "Borders", "Strip and buttons");
px("zoom-line-width", "Border width", "", 1, 4);
px("zoom-radius", "Corners", "", 6, 24);
box("zoom-padding", "Space around", "", "0 14px 12px", SIDES);
color("zoom-thumb-color", "Frame", "Follows Accent", { part: "Window" });
color("zoom-thumb-background", "Fill", "");
color("zoom-selection-color", "Edges", "While dragging over the plot", { part: "Selection" });
color("zoom-selection-background", "Fill", "");
px("zoom-button-size", "Size", "", 32, 56, { min: 20, part: "Buttons" });
number("zoom-button-text", "Text size", "", { usual: 0.78, min: 0.6, max: 1.4, step: 0.02, unit: "rem" });
color("zoom-button-color", "Text", "Follows Text");
color("zoom-button-background", "Background", "");
px("zoom-gap", "Gap to the strip", "", 8, 32);

group = "motion";
choice("animation", "Motion", "The system setting for reduced motion always wins", {
  usual: "auto",
  options: [
    ["auto", "On"],
    ["none", "Off"],
  ],
});
number("enter-duration", "Enter", "A chart appears", { usual: 600, min: 0, max: 3000, step: 50, unit: "ms" });
number("update-duration", "Update", "Old rows move to new ones, and the view while zooming", {
  usual: 400,
  min: 0,
  max: 2000,
  step: 50,
  unit: "ms",
});
number("hover-duration", "Hover", "Marks and tooltip fade", { usual: 140, min: 0, max: 800, step: 20, unit: "ms" });
choice("easing", "Easing", "", {
  usual: "ease-out",
  options: [
    ["ease-out", "Ease out"],
    ["ease-in-out", "In and out"],
    ["linear", "Linear"],
  ],
});

export const SETTINGS: readonly Setting[] = list;
export const BY_NAME: ReadonlyMap<string, Setting> = new Map(list.map((setting) => [setting.name, setting]));
export const settingsOf = (id: GroupId): Setting[] => list.filter((setting) => setting.group === id);
