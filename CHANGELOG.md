# Changelog

What changed in each release of vanilla-charts, newest first. Versions follow [Semantic Versioning](https://semver.org). Before 1.0, a minor or patch release can contain breaking changes. They are listed under their own heading.

## 0.1.5 (2026-12-26)

The project wears its own logo and colors. The library itself is the same as 0.1.4.

### Changed

- The website, its icon, and the README carry the Vanilla Charts logo and colors. The default colors of the charts stay as they were.
- Links to the website show a preview picture when you share them.

### Fixed

- On narrow phones the search button at the top of the website was squeezed. It has its full size again.

## 0.1.4 (2026-12-26)

Every export explains itself in the editor. No chart looks or works differently.

### Added

- Doc comments for every exported class, function, type, and constant. For a chart class they say what it shows and which fields its rows need.
- Module docs for `@vemox/vanilla-charts/arrays` and `@vemox/vanilla-charts/styles` on JSR.

## 0.1.3 (2026-12-26)

The legend reacts to clicks: pick a series, a row, or a group, and the others step back until you change it.

### Added

- In 46 charts the legend entries are buttons. A click keeps that series in front and fades the others. A second click shows all again. The selection survives new rows, `appendData`, themes, CSS changes, and a new size. See [Legend](docs/guide.md#legend).
- `seriesInteraction` with `mode: "isolate"` hides the others instead. Value axes, stacks, and grouped bars then fit the series that is left. `dimOpacity` sets how faint the others are, and `toggleOff: false` keeps a selection on the second click.
- `chart.select(nameOrPosition)`, `chart.selected`, `chart.setSeriesInteraction(value)`, and the `onSelect` callback.
- The list beside donut, pie, gauge, and other round charts can be reached with Tab.
- CSS variables `--charts-dim-opacity`, `--charts-legend-active-color`, `--charts-legend-active-border`, `--charts-legend-radius`, and `--charts-legend-dim-opacity`.
- For charts of your own: `picks`, `strength`, `pale`, `inOrder`, and `fixLegend` in `ChartBase`. See [Your own chart](docs/guide.md#your-own-chart).

### Changed

- The clickable legend is on by default. `seriesInteraction: false` brings the plain one back.
- Legend entries are `<button>` elements instead of `<div>`. Their class is still `cc-legend-item`, and the legend takes the same room. On touch screens it is 8 px taller.

### Fixed

- Candlestick, OHLC, Price / Volume, Kagi, Point and Figure, Volume Profile, Waterfall, and Bullet never showed their legend. They do now, so their cards are one legend line taller.

## 0.1.2 (2026-12-26)

A hundred million rows on a phone, faster drawing for every line and area chart, and charts that stay readable with many rows.

### Added

- `setArrays({ index, read })` draws a series whose rows stay elsewhere. Only the index is in memory, 21 MB for 100 million rows, and the chart asks `read` for the rows around the view. See [Rows that stay elsewhere](docs/guide.md#rows-that-stay-elsewhere).
- `mergeIndexes(parts)` builds one index from pieces, for example from several workers.
- `strokeLine`, `fillArea`, `columns`, and `ColumnPen` for your own charts: they draw thousands of points at the cost of one bar for each pixel column.
- Colors in rows, themes, and tooltips can be any CSS color, such as `tomato`, `rgb(20 184 166 / 50%)`, or `oklch(0.7 0.15 180)`. Before, names and newer notations were ignored without a message.

### Changed

- Names beside bars leave out some rows instead of overlapping when there is no room for all of them. Lists beside round charts, tables, KPI grids, status lists, progress bars, Likert scales, and icon charts end with a line such as “+26 more”.
- `clear()` empties every chart. On eleven of them, such as Funnel, it did nothing.
- `setData` on a `sample` chart ends its made-up stream, so `Engine.streaming` never adds rows to your data.
- `appendData` with `transition.durationMs` now takes that long. The value was stored and not used.
- Numbers from a trillion on are shortened with “T”.

### Fixed

- Tornado: the bar under the pointer is the one that lights up, also when the rows are not sorted.
- Renko: bricks were missing when a price has no exact binary form, such as 0.3 with bricks of 0.1. A brick size that would print without end throws a `RangeError` instead of freezing the page.
- Funnel, Pareto, and Donut: no more “NaN%” in the tooltip when a value is missing or the first one is zero. A negative value no longer distorts the shares of a donut.
- Range Area: the value axis includes the middle line, so the line no longer leaves the plot.
- Dot Plot, Dumbbell, Range Plot, and Multi-Ring Progress: marks shrink with the space for a row instead of covering their neighbors or disappearing.
- 999,999 is labeled “1M” and not “1000k”.
- Zoom: a mouse button released outside the plot no longer leaves a drag behind.
- The row numbers below a line chart that is zoomed in to a few rows are no longer rounded.
- `clear()` also removes the legend entries of the old rows.

### Performance

Time for a whole frame, painting included, on a computer with two cores and no graphics card, compared to 0.1.1:

| Chart | 0.1.1 | 0.1.2 |
|---|---|---|
| Line, zoomed to 20,000 noisy rows | 1,948 ms | 10 ms |
| Area, zoomed to 20,000 noisy rows | 375 ms | 17 ms |
| Stream Graph, 5,000 rows | 2,383 ms | 18 ms |
| Stacked Area, 5,000 rows | 520 ms | 12 ms |
| First draw of 100 million rows, script only | 307 ms | 167 ms |

- `buildIndex` runs in a small WebAssembly module and falls back to JavaScript where a content security policy forbids it.
- Violin, Ridgeline, Density, Histogram, and Box + Strip charts with more than 20,000 values keep their statistics until the rows change.

## 0.1.1 (2026-12-25)

Zoom, motion, series of up to 100 million rows, and a CSS variable for every line.

### Added

- `zoom: true` on 22 charts with an order along x: drag, wheel, pinch, keyboard, and an overview strip. With `zoomTo`, `resetZoom`, `view`, and `onZoom`. See [Zoom](docs/guide.md#zoom).
- Motion: charts enter, move from old to new rows, and fade marks under the pointer. `animation`, `setAnimation`, `replay`, `Engine.animation`, and `--charts-animation` control it. See [Motion](docs/guide.md#motion).
- `setArrays` and the `arrays` option draw lines and areas from plain number arrays. `buildIndex` prepares them in a worker. See [Large series](docs/guide.md#large-series).
- 80 new CSS variables for line widths, dash patterns, spacing, hover, zoom, legend, title, and tooltip. See [CSS variables](docs/css-variables.md).
- The [style studio](https://vemox.github.io/vanilla-charts/studio.html) with presets, palettes, contrast checks, and a live preview.

### Changed

- Lines are thinner: 1 px instead of 2. Dots have a radius of 3 instead of 3.5.
- The default padding is `{ top: 16, right: 16, bottom: 30, left: 44 }` instead of `{ top: 28, right: 18, bottom: 36, left: 48 }`.
- Heatmaps have their own colors on a light card, and colors blend from one stop to the next.
- The plot height is a variable, `--charts-plot-height`. Before, it needed a rule for `.cc-plot`.

### Fixed

- Colors no longer blink when the pointer moves from mark to mark.

### Breaking changes

- The hit test helpers `nearestSeriesSegment`, `nearestSmoothSeries`, `nearestStepHit`, `hitAreaBand`, `hitEvenPolyline`, `hitEvenSeries`, `hitEvenFill`, `hitEvenRibbon`, `hitColumn`, `hitColumnSpan`, `hitRowBar`, and `hitEvenStep` are gone. This affects only charts of your own that import them. Use `slotAt` for bars and columns, `pointAt` for points on a line, and `stepAt` for steps:

```ts
import { slotAt } from "@vemox/vanilla-charts";

this.hoverIdx = slotAt(this.mx, left, width, this.data.length);
```

- To get the wider lines of 0.1.0 back, set `--charts-line-width: 2`.

## 0.1.0 (2026-12-19)

First release on npm and JSR.

### Added

- 128 canvas charts for plain TypeScript and JavaScript, without dependencies.
- One constructor for all of them: an element, an options object, and an array of plain rows.
- `appendData` for live data, drawn once per frame.
- Dark and light themes, and `--charts-*` CSS variables for colors, text, and corners.
- Keyboard access, screen reader text, and support for reduced motion.
- `ChartBase` for charts of your own.
