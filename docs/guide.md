# Guide

## Install

```bash
npm install @vemox/vanilla-charts
# or, from JSR
npx jsr add @vemox/vanilla-charts
```

Import the stylesheet once. It styles `.cc-*` classes only and leaves the rest of your page alone.

```ts
import "@vemox/vanilla-charts/style.css";
```

JSR packages carry no CSS files. There, or without a CSS loader, add it from code:

```ts
import { injectStyles } from "@vemox/vanilla-charts/styles";

injectStyles();
```

The package is ESM. `require("@vemox/vanilla-charts")` works in Node 20.19, 22.12, and later.

## First chart

```ts
import { LineChart } from "@vemox/vanilla-charts";

const chart = new LineChart(document.querySelector("#sales"), {
  title: "Sales",
  series: ["Online", "Store"],
  data: [
    { label: "Mon", values: [12, 18] },
    { label: "Tue", values: [14, 11] },
    { label: "Wed", values: [19, 16] },
  ],
});
```

Every chart has the same constructor: an element and an options object. The chart fills the width of the element. Its plot is 270px tall. Set another height with `--charts-plot-height`.

A chart without rows shows “No data”. `sample: true` fills it with made-up rows, which is useful for a gallery or a first look.

## Data

Rows are plain objects. [Charts and their rows](charts.md) shows one row for each of the 128 charts.

```ts
chart.setData(rows); // replaces the rows
chart.setData(rows, { copy: true }); // keeps a copy instead of your array
chart.clear();
```

- The chart keeps your array and never changes your row objects. `appendData` pushes into that array.
- An edit in place shows after `chart.update()`. Above 5,000 rows, or 20,000 numbers in lists of `values`, call `chart.bumpData()` first.
- A missing value, `null`, `NaN`, or an infinity is skipped. `setData` throws if a row is not an object.
- Numbers must be numbers. Some databases return decimals as strings: convert `"12.5"` with `Number()` first.
- Dates are shown in UTC, like the ISO string `2026-01-31`. A `Date` made from local parts can land on the day before. Use `Date.UTC(…)` or an ISO string.
- Axes pick round numbers around the values. `yDomain` and `xDomain` fix the ends.

## Options

| Option | Default | Effect |
|---|---|---|
| `data` | none | Rows to draw right away |
| `title` | name of the chart | Heading and accessible name |
| `description` | none | What the chart shows, in a sentence. Screen readers read it after the title |
| `header` | `true` | Show the title row |
| `series` | “Series 1”, … | Names for the entries of `values`, or for the two measures of a paired chart |
| `categories` | order of appearance | Order and names of categories, axes, or periods |
| `columns` | order of appearance | The same for heatmap and matrix columns |
| `xDomain`, `yDomain` | from the rows | Fixed `[low, high]` of an axis |
| `max` | `100` | Full scale of gauges, rings, and progress bars |
| `format` | short numbers | `(value) => string` for axes, labels, and tooltips |
| `tooltip` | built in | `(row, index) => ({ title, rows })`. Leave a field out to keep the built-in text |
| `caption` | depends on the chart | Short text inside a gauge, donut, or stat card |
| `theme` | `"dark"` | `"dark"`, `"light"`, or an object with theme colors |
| `padding` | `{ top: 16, right: 16, bottom: 30, left: 44 }` | Space around the plot |
| `showStats` | `false` | Row count, average, and maximum below the plot |
| `fontFamily`, `fontSize` | page font stack, `11` | Canvas text |
| `maxDpr` | `3` | Upper limit for the canvas resolution |
| `animation` | `true` | `false`, or durations. See [Motion](#motion) |
| `zoom` | `false` | `true`, or an object. See [Zoom](#zoom) |
| `onZoom` | none | `({ from, to }) => void` with the rows in view, after a person zoomed or moved the chart |
| `seriesInteraction` | `true` | What a click in the legend does: `{ mode, dimOpacity, toggleOff }`, or `false`. See [Legend](#legend) |
| `onSelect` | none | `(selection) => void` with `{ label, index }` of the selected legend entry, or null |
| `arrays` | none | Number arrays instead of rows, for line and area charts. See [Large series](#large-series) |
| `sample` | `false` | Made-up rows |
| `onError` | console | Called when this chart fails to draw |

A few charts have options of their own. They are listed with [their rows](charts.md).

```ts
new GradientBarChart(element, {
  data: rows,
  yDomain: [0, 500],
  format: (value) => `${value} €`,
  tooltip: (row) => ({ title: `Week ${row.label}` }),
});
```

## Live data

`appendData` queues rows. The charts share one animation frame, so any number of calls between two frames costs one draw.

```ts
chart.appendData(row);

chart.appendData(rows, {
  mode: "rolling",
  maxPoints: 100_000, // the oldest rows leave
  overflowPolicy: "drop-oldest", // or "queue", "reject"
});
```

A hidden page does not draw. Rows wait in the queue, up to `maxPendingPoints` (200,000), and the call returns how many were accepted and dropped. `chart.flushPending()` applies the queue at once.

A zoomed chart that shows the newest row keeps showing it. `transition: { enabled: true, durationMs: 180 }` lets the value axis of line and area charts glide to a new range.

## Motion

Charts enter when they scroll into view, move from old to new rows, and fade marks in and out under the pointer. All of it can be turned off or timed:

```ts
import { Engine, LineChart } from "@vemox/vanilla-charts";

Engine.animation = false; // every chart on the page

new LineChart(element, { data, animation: false }); // one chart
new LineChart(element, { data, animation: { enter: 300, update: 200, hover: 80, easing: "linear" } });

chart.setAnimation(false); // later
chart.replay(); // enter again
```

```css
.dashboard {
  --charts-animation: none; /* or single durations: */
  --charts-enter-duration: 300ms;
}
```

`enter` is 600 ms, `update` 400 ms, and `hover` 140 ms. The first of these that applies wins: the system setting for reduced motion, `Engine.animation = false`, the `animation` option, CSS. More than 2,000 rows are swapped without a transition, and `appendData` never waits for one.

## Legend

Click a name in the legend, and its series stays in front while the others fade. Click it again, and all of them are back. Click another name, and the selection moves there.

```ts
const chart = new LineChart(element, {
  data,
  series: ["Online", "Store", "Phone"],
  onSelect: (selection) => console.log(selection), // { label: "Store", index: 1 } or null
});

chart.select("Store"); // by name, or by position: chart.select(1)
chart.selected; // { label: "Store", index: 1 }
chart.select(null); // show all
```

This is on by default. `seriesInteraction` changes it:

```ts
seriesInteraction: {
  mode: "isolate", // hide the others. Default "highlight", which fades them
  dimOpacity: 0.3, // opacity of the others in "highlight" mode. Default 0.18
  toggleOff: false, // a second click changes nothing. chart.select(null) still shows all
}

seriesInteraction: false; // a legend without buttons

chart.setSeriesInteraction({ mode: "isolate" }); // later
```

`dimOpacity` can also come from CSS, with `--charts-dim-opacity`.

In `isolate` mode the names of the hidden series stay in the legend, so you can go straight to one of them. Line, area, grouped, and stacked charts fit their value axis to the series that is left, and a layer of a stack moves down to the axis. Shares stay what they are: a slice keeps its place and its percentage of the whole. The tooltip leaves out what is hidden.

### What keeps the selection

The selection belongs to the chart and lasts until someone changes it. `setData`, `appendData`, `update`, `setTheme`, new CSS, and a new size do not touch it. It follows the name, so rows and series may change their order. When the name is no longer in the data, all series come back and `onSelect` gets null. A chart that is empty for a moment, while the next rows load, finds its selection again.

Your rows are never changed. Two charts never share a selection, but you can link them. `select` does not call `onSelect`, so there is no loop:

```ts
const lines = new LineChart(a, { data, series, onSelect: (one) => bars.select(one?.label ?? null) });
const bars = new StackedBarChart(b, { data, series, onSelect: (one) => lines.select(one?.label ?? null) });
```

### Charts with a clickable legend

| A name stands for | Charts |
|---|---|
| A series | Multi-Series Line, Smooth Trend Lines, Layered Area, Stacked Area, 100% Stacked Area, Stream Graph, Grouped Bar, Stacked Bar, 100% Stacked Bar, Polar Stacked Bar, Marimekko, Likert Scale |
| One of two measures or sides | Dumbbell, Population Pyramid, Diverging Bar, Pareto, Dual-Axis Line, Range Area, Histogram + Normal Fit, Bullet, Comparison Bars, Spark Combo, Venn Diagram, Euler Diagram |
| A row | Donut, Pie, Semicircle Donut, Distribution Rose, Waffle, Radial Gauge, Radial Bar, Multi-Ring Progress, Radar, Bump, Bump Area |
| A group | Scatter Plot, Bubble, Node Graph, Circular Treemap |
| A direction | Candlestick, OHLC, Price / Volume, Kagi, Point and Figure, Volume Profile, Waterfall |

Comparison Bars and Spark Combo are small charts without a visible legend. There, `select` does the same from code. The other charts have no legend, or one that names a single series, so there is nothing to click.

## Zoom

```ts
const chart = new CandleChart(element, {
  data: bars,
  zoom: true,
  onZoom: ({ from, to }) => console.log(from, to),
});

chart.zoomTo(200, 320); // rows by index, both included
chart.view; // { from: 200, to: 320 }
chart.resetZoom();
```

| Input | Effect |
|---|---|
| Drag over the plot | Zoom into the marked part |
| Shift and drag, or a sideways wheel | Move the view |
| Ctrl or ⌘ and the wheel, or a trackpad pinch | Zoom at the pointer |
| Two fingers, one finger sideways | Zoom, and move the view |
| Double click | Show everything |
| `+` `−` `0`, Shift with `←` `→` | Zoom in, zoom out, everything, move. The plot needs the focus |
| Strip below the plot | Drag the window, pull its ends, or press beside it |

The wheel alone scrolls the page. Pass an object to change that and the rest:

```ts
zoom: {
  wheel: true, // zoom with the wheel alone
  drag: "pan", // a drag moves the view instead of marking a part
  overview: false, // no strip
  buttons: false, // no buttons
  minRows: 20, // fewest rows in view. Default 5
}
```

`zoom` works on charts with an order along x: Area, Multi-Series Line, Smooth Trend Lines, Layered Area, Stacked Area, 100% Stacked Area, Step Line, Step Area, Range Area, Dual-Axis Line, Stream Graph, Gradient Bar, Stacked Bar, Grouped Bar, 100% Stacked Bar, Diverging Bar, Lollipop, Candlestick, OHLC, Price / Volume, 1D Heatmap, and Error Bar. Other charts ignore it. The value axis fits the rows in view.

`zoomTo` does not call `onZoom`, so two charts can follow each other without a loop:

```ts
const price = new LineChart(a, { data, zoom: true, onZoom: ({ from, to }) => volume.zoomTo(from, to) });
const volume = new AreaChart(b, { data, zoom: true, onZoom: ({ from, to }) => price.zoomTo(from, to) });
```

## Large series

Line and area charts build an index over a long series: the lowest, highest, and mean value of blocks of rows. A draw reads a few blocks for each pixel, so a hundred million rows draw as fast as a thousand. Where many rows share a pixel, the chart shows their range as a band and their mean as a line. A one-row spike stays visible. Zoomed in, the band turns into a line and then into single points.

Row objects are fine up to about a million. For more, pass plain arrays. A `Float32Array` takes 4 bytes for each value, an object about 100.

```ts
const chart = new LineChart(element, {
  zoom: true,
  series: ["Voltage"],
  arrays: {
    y: voltage, // a typed array, or one array for each series. NaN is a gap
    start: Date.UTC(2026, 0, 1), // x of the first row. Default 1
    step: 1000, // distance between rows. Default 1
    time: true, // x is milliseconds, so show dates and times
  },
});

chart.setArrays({ y: next }); // other rows
```

The chart keeps your arrays and does not copy them. After a change in place, call `setArrays` again.

The index takes a few milliseconds for a million rows and about 150 for a hundred million. Build it in a worker to keep the page free. The arrays move over without a copy:

```ts
// worker.ts
import { buildIndex } from "@vemox/vanilla-charts/arrays";

addEventListener("message", async ({ data: url }) => {
  const y = new Float32Array(await (await fetch(url)).arrayBuffer());
  const index = buildIndex(y);
  const parts = index.levels.flatMap(({ min, max, mean }) => [min.buffer, max.buffer, mean.buffer]);
  postMessage({ y, index }, { transfer: [y.buffer, ...parts] });
});

// page.ts
worker.addEventListener("message", ({ data }) => chart.setArrays(data));
```

### Rows that stay elsewhere

A hundred million rows are 400 MB, too much for most phones. Their index is 21 MB, and it is all the chart needs until someone zooms in. So give it the index and a function that reads rows, instead of the rows:

```ts
chart.setArrays({
  index,
  // Rows `from` up to, but not including, `to`. At once or as a promise.
  read: async (from, to) => {
    const range = `bytes=${from * 4}-${to * 4 - 1}`;
    const response = await fetch("/voltage.f32", { headers: { range } });
    return new Float32Array(await response.arrayBuffer());
  },
});
```

The chart asks for pages of 32,768 rows around the view and keeps the last 128 of them for each series. While a page is on its way, the range of its rows is on screen. With several series, `index` is a list and `read` gets the number of the series as its third argument.

To build the index without having all rows in memory, index one piece after another and put the results together. The length of every piece but the last must be a multiple of 64. Pieces can come from several workers:

```ts
import { buildIndex, mergeIndexes } from "@vemox/vanilla-charts/arrays";

const parts = [];
for await (const piece of pieces) parts.push(buildIndex(piece));
const index = mergeIndexes(parts);
```

`buildIndex` uses a small WebAssembly module for `Float32Array`. Where a content security policy forbids it, the same loop runs in JavaScript and takes about twice as long.

Scatter charts above 2,000 rows draw one mark per screen cell, and the tooltip says how many rows share it. The other charts draw every row in view. They are meant for what a person can read: hundreds of marks at a time, not a hundred thousand. Where names would overlap, some are left out, and lists end with a line such as “+26 more”. The arrow keys still reach every row. With `zoom`, bar and price charts can hold long series and show a part of them.

## Import one chart

```ts
import { SankeyChart } from "@vemox/vanilla-charts/charts/sankey-chart";
```

A bundler that removes unused code gets the same result from `import { SankeyChart } from "@vemox/vanilla-charts"`. The registry (`CHART_REGISTRY`) refers to all charts, so importing it brings all of them in.

## Themes

`theme: "dark"` and `theme: "light"` are built in. `chart.setTheme("light")` switches a live chart. An object replaces single colors:

```ts
chart.setTheme({ name: "dark", bg: "#10131a", accent: "#ffb454" });
```

Colors in the object, in rows, and in tooltips can be any CSS color except `var()`, such as `tomato` or `oklch(0.7 0.15 180)`. For `var()`, use the CSS variables below.

CSS variables do the same without code, and follow your page. See [CSS variables](css-variables.md).

```css
.dashboard {
  --charts-background: var(--surface);
  --charts-foreground: var(--text);
  --charts-series-1: oklch(0.72 0.14 185);
  --charts-line-width: 1.5px;
}
```

## Lifecycle

| Call | What it does |
|---|---|
| `update()` | Draws on the next frame |
| `resize()` | Measures the element again. A `ResizeObserver` calls it for you |
| `setTheme(theme)` | Swaps the colors |
| `setAnimation(value)` | Changes the `animation` option |
| `replay()` | Lets the chart enter once more |
| `restyle()` | Reads the CSS variables again. A changed `class` or `data-theme` on any parent, and a new color scheme, do this for you |
| `destroy()` | Removes the listeners and the elements, and lets go of your rows |

Call `destroy()` when the element leaves the page. A chart outside the viewport is not drawn until it scrolls in or the page is printed.

`Engine` is the shared loop. `Engine.onError = (error, chart, phase) => …` receives errors from all charts. One failing chart does not stop the others. `Engine.streaming = true` adds made-up rows to `sample` charts.

## Server rendering

Importing the package does not touch the DOM, so it is safe in Node. A chart needs a real element: create it in the browser.

## Price charts

Candles, OHLC, and Heikin-Ashi take `{ o, h, l, c }`. Renko, Kagi, and point and figure take one `price` per row and drop time.

```ts
new KagiChart(element, { data: prices, reversal: 2 });
new PointFigureChart(element, { data: prices, boxSize: 1, reversal: 3 });
new VolumeProfileChart(element, { data: bars, bins: 32, valueArea: 0.7 });
```

The transforms are exported as functions: `heikinAshi`, `renkoBricks`, `kagiLines`, `pointAndFigure`, `volumeProfile`.

## Accessibility

- The canvas is focusable and has the title as its name, with `description` after it. Arrow keys, Home, and End step through the marks and announce each one. Escape closes the tooltip. On a chart with `zoom`, plus, minus, and 0 change the view, and Shift with the arrow keys moves it.
- On a touch screen a tap opens the tooltip. It stays until the next tap or scroll.
- Legend entries are buttons. Tab reaches them, Enter and Space select one. `aria-pressed` marks the selected entry, the others say that they are faded or hidden, and the change is announced. A frame and hollow swatches show the same without color.
- The tooltip and the legend are HTML text. Values are never parsed as HTML.
- Under `prefers-reduced-motion`, all motion and sample streams are off. No option turns them back on.
- A canvas has no structure for a screen reader. If the numbers matter, put a table with the same rows next to the chart.

## Your own chart

Extend `ChartBase`. `rows()` returns the rows with a color slot and a label filled in.

```ts
import { ChartBase, type ChartOptions, type Shaped } from "@vemox/vanilla-charts";

export class DotsChart extends ChartBase<Shaped> {
  constructor(element: HTMLElement, options?: ChartOptions) {
    super(element, "Dots", "dots", options);
    this.start();
  }

  override render(): void {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const rows = this.rows();
    const axis = this.yScale();
    rows.forEach((row, i) => {
      ctx.beginPath();
      ctx.arc(((i + 0.5) / rows.length) * w, h - axis.at(row.y) * h, 4, 0, Math.PI * 2);
      ctx.fillStyle = this.tone(row).a;
      ctx.fill();
    });
  }
}
```

A legend that reacts to clicks takes two steps: say what an entry stands for, and draw with the strength of its series.

```ts
export class TracksChart extends ChartBase<Shaped> {
  protected override picks = "series" as const; // or "rows", when each row has a legend entry

  constructor(element: HTMLElement, options?: ChartOptions) {
    super(element, "Tracks", "tracks", options);
    this.nameSeries("values");
    this.start();
  }

  override render(): void {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const rows = this.rows();
    const axis = this.valueScale(rows.flatMap((row) => row.values));
    // Skips hidden series and draws the selected one last.
    this.inOrder(this.series.length, (s) => {
      const points = rows.map((row, i) => ({ x: (i / (rows.length - 1)) * w, y: h - axis.at(row.values[s]) * h }));
      strokeLine(ctx, points, this.pale(this.seriesAt(s)?.a ?? this.theme.fg, s), this.lineWidth);
    });
  }
}
```

`strength(s)` is the number behind `pale`: 1, less while another series is selected, and 0 when it is hidden. With `picks = "rows"`, `focus(row)` returns it for you. `fixLegend([{ label, color }])` in the constructor names entries that do not depend on the data.
