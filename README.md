<div align="center">

<a href="https://vemox.github.io/vanilla-charts/"><img src="https://raw.githubusercontent.com/vemox/.github/main/packages/vanilla-charts/png/banner.png" width="900" alt="Vanilla Charts: beautiful, capable charts for the web"></a>

**128 canvas charts for plain TypeScript and JavaScript.**<br>
No framework, no dependencies, up to 100 million rows, and every line and color comes from your CSS.

[![npm](https://img.shields.io/npm/v/%40vemox%2Fvanilla-charts?color=14ad97&label=npm)](https://www.npmjs.com/package/@vemox/vanilla-charts)
[![JSR](https://img.shields.io/jsr/v/%40vemox/vanilla-charts?color=14ad97&label=jsr)](https://jsr.io/@vemox/vanilla-charts)
[![Apache 2.0 license](https://img.shields.io/badge/license-Apache--2.0-14ad97)](LICENSE)

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?style=flat&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/p1mo)

[Live demo](https://vemox.github.io/vanilla-charts/) · [Guide](docs/guide.md) · [All charts](docs/charts.md) · [CSS variables](docs/css-variables.md) · [Theme studio](https://vemox.github.io/vanilla-charts/#/studio) · [Changelog](https://vemox.github.io/vanilla-charts/#/changelog)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/gallery-dark.webp">
  <img src="docs/media/gallery-light.webp" width="900" alt="Twelve charts: line, grouped bar, node graph, candles, Sankey, heatmap, treemap, violin, sunburst, gauge, ridgeline, and calendar heatmap">
</picture>

</div>

## Install

```bash
npm install @vemox/vanilla-charts      # npm
npx jsr add @vemox/vanilla-charts      # JSR
deno add jsr:@vemox/vanilla-charts     # Deno
```

Add the styles once. From npm:

```ts
import "@vemox/vanilla-charts/style.css";
```

From JSR, or without a CSS loader:

```ts
import { injectStyles } from "@vemox/vanilla-charts/styles";

injectStyles();
```

<details>
<summary>Without a build step</summary>

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@vemox/vanilla-charts@0.1.5/dist/style.css">
<div id="sales"></div>
<script type="module">
  import { DonutChart } from "https://cdn.jsdelivr.net/npm/@vemox/vanilla-charts@0.1.5/+esm";

  new DonutChart(document.querySelector("#sales"), {
    data: [
      { label: "Online", value: 62 },
      { label: "Store", value: 38 },
    ],
  });
</script>
```

</details>

## Use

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

chart.setData(rows); // new rows
chart.destroy(); // when the element leaves the page
```

All 128 charts work this way: an element, an options object, and an array of plain rows. [Charts and their rows](docs/charts.md) shows the data for each one.

## API

### Options

`new LineChart(element, options)`. Every option can be left out.

| Option | Default | Effect |
|---|---|---|
| `data` | none | Rows to draw |
| `title` | name of the chart | Heading and accessible name |
| `description` | none | One sentence for screen readers |
| `header` | `true` | Show the title row |
| `series` | “Series 1”, … | Names for the entries of `values` |
| `categories`, `columns` | order of appearance | Order and names of categories and matrix columns |
| `xDomain`, `yDomain` | from the rows | Fixed `[low, high]` of an axis |
| `max` | `100` | Full scale of gauges, rings, and progress bars |
| `format` | short numbers | `(value) => string` for axes, labels, and tooltips |
| `tooltip` | built in | `(row, index) => ({ title, rows })` |
| `caption` | depends on the chart | Short text inside a gauge, donut, or stat card |
| `theme` | `"dark"` | `"dark"`, `"light"`, or an object with colors |
| `padding` | per chart | Space around the plot: `{ top, right, bottom, left }` |
| `showStats` | `false` | Row count, average, and maximum below the plot |
| `fontFamily`, `fontSize` | page font stack, `11` | Canvas text |
| `animation` | `true` | `false`, or durations: `{ enter, update, hover, easing }` |
| `zoom` | `false` | Zoom by drag, wheel, pinch, and keyboard, with an overview strip |
| `onZoom` | none | `({ from, to }) => void`, called with the rows in view |
| `seriesInteraction` | `{ mode: "highlight" }` | Click a legend entry to select its series. `"isolate"` hides the others, `false` turns it off |
| `onSelect` | none | `(selection) => void` with `{ label, index }`, or null when all are shown |
| `arrays` | none | Number arrays instead of rows, for very long lines and areas |
| `sample` | `false` | Fill the chart with made-up rows |
| `onError` | console | `(error, phase) => void`, called when this chart fails |

### Methods

| Method | Effect |
|---|---|
| `setData(rows)` | Replace the rows |
| `appendData(rows, options?)` | Add one row or many, for live data |
| `clear()` | Remove all rows |
| `setArrays({ y, start, step, time })` | Replace the rows of a line or area chart with number arrays |
| `zoomTo(from, to)`, `resetZoom()` | Show some of the rows, or all. `view` tells which |
| `select(entry)` | Select a legend entry by name or position. `null` shows all again. `selected` tells which |
| `setSeriesInteraction(value)` | Change what a click in the legend does |
| `setAnimation(value)`, `replay()` | Change the motion, or play the entrance again |
| `setTheme(theme)` | Switch the colors |
| `update()` | Draw again after you edited a row in place |
| `clearHover()` | Remove the crosshair and the tooltip |
| `resize()` | Measure the element again. Happens by itself when its size changes |
| `restyle()` | Read the CSS variables again. Happens by itself when a class changes |
| `destroy()` | Remove the chart and its listeners |

### Millions of rows

```ts
const chart = new LineChart(element, {
  zoom: true,
  arrays: { y: new Float32Array(100_000_000), start: Date.UTC(2026, 0, 1), step: 1000, time: true },
});
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/zoom-dark.webp">
  <img src="docs/media/zoom-light.webp" width="900" alt="A line chart of 100 million rows, zoomed in, with the overview strip and the zoom buttons below">
</picture>

A draw takes about a millisecond of script, whether the array holds a thousand or a hundred million rows. The [guide](docs/guide.md#large-series) shows how to load them in a worker.

On a phone, keep only the index in memory, 21 MB for 100 million rows, and let the chart read the rows it shows:

```ts
chart.setArrays({ index, read: (from, to) => loadRows(from, to) }); // an array or a promise
```

Without an index, give `count`. The chart draws a sample at once, so a billion rows show in a fraction of a second, and then reads all rows in short slices to replace it with the exact index. A peak of a few rows can be missing until then. `indexed` tells when it is done:

```ts
chart.setArrays({ count: 1_000_000_000, read: (from, to) => loadRows(from, to) });
const exact = await chart.indexed; // false if the rows were replaced first or could not be read
```

An array `y` of more than 67 million rows is handled the same way.

### Motion

```ts
Engine.animation = false; // off for every chart on the page
new LineChart(element, { data, animation: false }); // off for one
```

In CSS: `--charts-animation: none`. The system setting for reduced motion always wins.

### Clickable legend

In 46 charts the legend entries are buttons. The selected series stays in front, and the others fade until the next click:

```ts
const chart = new LineChart(element, {
  data,
  series: ["Online", "Store", "Phone"],
  seriesInteraction: { mode: "isolate" }, // hide the others instead of fading them
  onSelect: (selection) => console.log(selection?.label ?? "all"),
});

chart.select("Store"); // the same as a click
chart.select(null); // all of them again
```

The selection survives `setData`, `appendData`, a new theme, and a new size. The [guide](docs/guide.md#legend) lists the charts.

### Live data

```ts
socket.onmessage = (event) => {
  // Drawn once per frame, however many messages arrive.
  chart.appendData(JSON.parse(event.data), { mode: "rolling", maxPoints: 100_000 });
};
```

### Other exports

| Export | What it is |
|---|---|
| `Engine.animation` | Motion of all charts, on or off |
| `Engine.onError` | Set it to receive the errors of all charts |
| `buildIndex`, `mergeIndexes` | Prepare a very long series in a worker, whole or in pieces |
| `CHART_REGISTRY` | Every chart with its key, title, and class. Importing it brings in all charts |
| `ChartBase` | Base class for [your own chart](docs/guide.md#your-own-chart) |
| `heikinAshi`, `renkoBricks`, `kagiLines`, `pointAndFigure`, `volumeProfile` | Price transforms as functions |

## Styling

Set `--charts-*` variables on any element. They apply to every chart inside it.

```css
.dashboard {
  --charts-background: #0c2530;
  --charts-foreground: #e9f2f2;
  --charts-series-1: #f6b352;
  --charts-series-2: oklch(0.78 0.09 210);
  --charts-line-width: 1.5px;
  --charts-hover-opacity: 0.6;
}
```

<img src="docs/media/themes.webp" width="900" alt="The same line chart in three color themes">

<img src="docs/media/studio.webp" width="900" alt="The theme studio: tabs and data colors on the left, a dashboard of live charts on the right">

The [reference](docs/css-variables.md) lists every variable, from line widths to the tooltip shadow, and the [theme studio](https://vemox.github.io/vanilla-charts/#/studio) writes this CSS for you: starting points, light and dark palettes from one brand color, checks for contrast and color vision, and every variable with a live preview.

## All charts

| Family | |
|---|---|
| **Time series**<br>24 charts | Area · Multi-Series Line · Smooth Trend Lines · Layered Area · Candlestick · Stacked Area · Stream Graph · Step Line · Spiral Plot · Small Multiples · OHLC · Horizon · Control · Cycle Plot · Dual-Axis Line · 100% Stacked Area · Cohort Retention · Price / Volume · Range Area · Step Area · Heikin-Ashi · Renko · Kagi · Point and Figure |
| **Comparison**<br>25 charts | Grouped Bar · Gradient Bar · Stacked Bar · Horizontal Bar · Lollipop · Bullet · Dot Plot · Dumbbell · Waterfall · Slope · Range Plot · Population Pyramid · Funnel · Marimekko · Diverging Bar · Pyramid · Bump · Bump Area · Gantt · Barcode · Pareto · Timeline · 100% Stacked Bar · Likert Scale · Tornado |
| **Composition**<br>10 charts | Donut · Distribution Rose · Pie · Waffle · Treemap · Sunburst · Semicircle Donut · Pictogram · Circular Treemap · Icicle |
| **Radial**<br>6 charts | Radial Gauge · Radial Bar · Radar · Radial Histogram · Polar Stacked Bar · Polar Line |
| **Distribution**<br>31 charts | Bubble · Heatmap · Quadrant · Parallel Coordinates · Scatter Plot · Connected Scatter · Histogram · Box Plot · Strip Plot · Ridgeline Plot · Violin Plot · Density Plot · Beeswarm · Calendar Heatmap · Matrix · Categorical Scatter · Hexagonal Binning · Contour Plot · Jitter Plot · 1D Heatmap · Regression Plot · Scatter Matrix · Ternary Plot · CDF Plot · Box + Strip Combo · Histogram + Normal Fit · Bubble Timeline · 2D Histogram · Error Bar · Correlogram · Volume Profile |
| **Widgets**<br>22 charts | KPI Summary · Sparkline · Spark Bar · Win / Loss · Progress Ring · Progress Bars · Stat Card · Icon · Word Cloud · Table · Icon Array · Spark Bullet · Spark Donut · Spark Candles · Spark Heat Strip · Spark Range · Spark Combo · Sparkline Table · KPI Grid · Status List · Comparison Bars · Multi-Ring Progress |
| **Flow**<br>10 charts | Node Graph · Arc Diagram · Sankey Diagram · Circle Packing · Chord Diagram · Venn Diagram · Tree Diagram · Dendrogram · Euler Diagram · Alluvial Diagram |

## Good to know

- **Browsers.** Checked in Chromium and in WebKit, the engine of Safari. Not yet tested in Firefox.
- **Accessibility.** Arrow keys step through the marks and announce each one. Tab reaches the legend entries. If the numbers matter, put a table with the same rows next to the chart.
- **Server rendering.** Importing the package is safe in Node. Create the charts in the browser.
- **Size.** 36 kB gzipped with one line chart, 114 kB with all 128.

## License

[Apache License 2.0](LICENSE). Copyright 2026 vemox.

The license covers the code. The logo and the banner belong to vemox and have [terms of their own](https://github.com/vemox/.github/blob/main/LICENSE-MEDIA.md).
