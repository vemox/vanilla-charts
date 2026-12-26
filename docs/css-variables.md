# CSS variables

Prefix: `--charts-`. Unset variables leave the active light or dark theme alone. A value is read from the chart card, so a rule on a parent or on the container is inherited, and two charts on one page can differ.

Do not set `--charts-*` on `.cc-chart` in the library stylesheet. That would block inheritance. The card sets `--cc-*` after resolving colors, which is what the chrome reads.

Any color the browser accepts works: hex, `rgb()`, `hsl()`, named colors, `var()`, and also `oklch()`, `lab()`, and `color()`, which are converted to sRGB. A value the browser rejects is ignored and the theme stays. A font family containing `;`, `{`, `}`, or `<` is ignored. Lengths on the canvas are plain pixels and are clamped.

`getComputedStyle` runs when the chart is first drawn and when `style` or `class` changes on the container, the card, or the document element. It does not run on every frame.

You do not have to write them by hand: the [style studio](https://vemox.github.io/vanilla-charts/studio.html) shows every variable on live charts and gives you the CSS.

## Colors

| Variable | Default | Effect |
|---|---|---|
| `--charts-background` | theme background | Card fill and canvas `theme.bg` |
| `--charts-foreground` | theme foreground | Title, canvas `theme.fg` |
| `--charts-text-color` | unused | Same as foreground, only if foreground is unset |
| `--charts-muted-color` | theme muted | Axis labels, legend text |
| `--charts-faint-color` | theme faint | Empty-state text |
| `--charts-primary` | theme accent | Status chip and focus ring, via `theme.accent` |
| `--charts-secondary` | unused | Series 2, only if `--charts-series-2` is unset |
| `--charts-grid-color` | 9% of a custom foreground, else theme grid | `drawGrid` stroke |
| `--charts-grid-strong` | 16% of a custom foreground, else theme gridStrong | Zero lines, frames, dividers, and links |
| `--charts-axis-color` | 26% of a custom foreground, else theme hairline | Axis and leader lines, node edges |
| `--charts-good` | theme good | Up, gain, win, and OK marks. Calendar heatmap and heat strip ramps |
| `--charts-bad` | theme bad | Down, loss, and failure marks. Control limits |
| `--charts-marker` | card background | Gaps between shapes and the ring around a dot. Set it when the card is transparent |
| `--charts-track-color` | 8% of foreground | Unfilled part of a ring, bar, icon array, or empty cell |
| `--charts-highlight-color` | 14% of foreground | Wash over a hovered wedge, segment, or table row. Value area in the volume profile |
| `--charts-heat-low` | `#22548c`, light `#dcefe9` | Heatmap and 1D heatmap: the lowest value |
| `--charts-heat-mid` | `#22c5b4`, light `#2aa79b` | Same: the middle. Colors blend from one stop to the next |
| `--charts-heat-high` | `#fbbf24`, light `#0c4a5b` | Same: the highest value |
| `--charts-series-1` … `--charts-series-8` | palette stop `a` | That series, on the chart currently drawing. The light and dark defaults differ, so each keeps its contrast |
| `--charts-series-N-end` | same as the start | Gradient end for that series |
| `--charts-cursor-color` | axis color | Vertical line under the pointer |
| `--charts-border-color` | card hairline | Border of the card and lines inside it |

## Lines

Every line is 1px unless you say otherwise. `0` removes it.

| Variable | Default | Effect |
|---|---|---|
| `--charts-line-width` | 1 | Series: lines, edges of areas, steps, links |
| `--charts-rule-width` | 1 | Wicks, whiskers, stems, connectors, target and limit lines |
| `--charts-axis-width` | 1 | Zero lines and frames |
| `--charts-grid-width` | 1 | Grid lines and rings |
| `--charts-outline-width` | 1 | Outlines of bubbles, sets, and hovered cells |
| `--charts-cursor-width` | 1 | Vertical line under the pointer |
| `--charts-target-width` | 2 | Target mark of a bullet chart, median of a box |
| `--charts-ring-width` | 1.5 | Rim in the card color around a dot |
| `--charts-halo-width` | 4 | Outline in the card color around text on marks |
| `--charts-grid-dash` | `none` | Dash pattern of the grid, such as `2 4` |
| `--charts-cursor-dash` | `none` | The same for the cursor |
| `--charts-reference-dash` | `4 3` | The same for target, limit, and share lines |

## Marks

| Variable | Default | Effect |
|---|---|---|
| `--charts-point-radius` | 3 | Dots of line, step, radar, control, and dual-axis charts, and of error bars. `0` hides them |
| `--charts-hover-radius` | 4.5 | Dots under the pointer |
| `--charts-hover-opacity` | 0.4 | Opacity of the other marks while one is hovered. `1` leaves them alone |
| `--charts-dim-opacity` | 0.18 | Opacity of the other series while one is selected in the legend. `seriesInteraction.dimOpacity` wins |
| `--charts-fill-opacity` | 1 | Strength of translucent fills. `0` leaves only the lines, `2` doubles them |
| `--charts-band-opacity` | 0.35 | Range between the lowest and highest row of a pixel, on very long series |
| `--charts-gap` | 2 | Space between cells, tiles, and ring segments |
| `--charts-bar-radius` | 4 | Corners of bars. A thin bar gets less |
| `--charts-bar-max-width` | 56 | Widest bar |
| `--charts-bar-ratio` | per chart | Share of its slot that a bar fills, 0–1 |
| `--charts-candle-max-width` | 24 | Widest candle |
| `--charts-cell-radius` | by size | Corners of heatmap cells and tiles |
| `--charts-donut-thickness` | per chart | Ring width of donut, semicircle donut, and gauge as a share of the radius, 0–1 |

## Text

| Variable | Default | Effect |
|---|---|---|
| `--charts-font-family` | Instrument Sans stack | Card, canvas, and tooltip text |
| `--charts-font-size` | 11 | Canvas text, 8–28. Headline numbers scale with it |
| `--charts-font-weight` | 400 | Canvas text, 100–900 |

## Motion

| Variable | Default | Effect |
|---|---|---|
| `--charts-animation` | on | `none` turns every movement off |
| `--charts-enter-duration` | 600ms | A chart appears |
| `--charts-update-duration` | 400ms | Old rows move to new ones, and the view moves while zooming |
| `--charts-hover-duration` | 140ms | Marks and the tooltip fade in and out |
| `--charts-easing` | `ease-out` | `linear`, `ease-out`, or `ease-in-out` |

## Card

These reach the HTML around the canvas. Any CSS value works.

| Variable | Default |
|---|---|
| `--charts-border-width` | `1px` |
| `--charts-border-radius` | `14px` |
| `--charts-shadow` | `none` |
| `--charts-header-padding` | `12px 14px 10px` |
| `--charts-header-background` | `none` |
| `--charts-header-border-width` | `1px`, also above the statistics |
| `--charts-title-size`, `--charts-title-weight` | `0.92rem`, `600` |
| `--charts-title-spacing` | `-0.01em`, the letter spacing |
| `--charts-title-color` | foreground |
| `--charts-status-color`, `--charts-status-background` | accent, 14% of it |
| `--charts-plot-height` | `270px`, `230px` below 640px |
| `--charts-mini-height` | `132px`, for `mini` charts |
| `--charts-plot-padding` | `8px 8px 10px` |
| `--charts-plot-background` | `none` |
| `--charts-pointer` | `crosshair`, the mouse cursor |
| `--charts-focus-color`, `--charts-focus-width` | accent, `2px` |
| `--charts-legend-align` | `center` |
| `--charts-legend-gap`, `--charts-legend-padding` | `6px 16px`, `0 14px 14px` |
| `--charts-legend-size`, `--charts-legend-color` | `0.72rem`, muted color |
| `--charts-legend-dot-size`, `--charts-legend-dot-radius` | `8px`, `2px` |
| `--charts-legend-active-color` | foreground, for the selected name and the one under the pointer |
| `--charts-legend-active-border`, `--charts-legend-radius` | axis color, `5px`, the frame around the selected name |
| `--charts-legend-dim-opacity` | `0.35`, for the other swatches while one name is selected |
| `--charts-stats-padding` | `10px 8px 12px` |
| `--charts-stats-size`, `--charts-stats-color` | `0.95rem`, accent |

## Zoom

| Variable | Default | Effect |
|---|---|---|
| `--charts-zoom-height` | `32px`, `44px` on touch screens | Overview strip |
| `--charts-zoom-padding`, `--charts-zoom-gap` | `0 14px 12px`, `8px` | Space around the strip and before the buttons |
| `--charts-zoom-background` | `none` | Strip |
| `--charts-zoom-border-color`, `--charts-zoom-line-width` | card hairline, `1px` | Borders of the strip and the buttons |
| `--charts-zoom-radius` | `6px` | Corners |
| `--charts-zoom-line-color` | series colors | Line in the strip |
| `--charts-zoom-strip-opacity` | `0.7` | The same line |
| `--charts-zoom-thumb-background`, `--charts-zoom-thumb-color` | 16% of the accent, accent | Window in the strip |
| `--charts-zoom-selection-background`, `--charts-zoom-selection-color` | 14% of the accent, accent | Part that a drag marks |
| `--charts-zoom-button-size`, `--charts-zoom-button-text` | `32px`, `0.78rem` | Buttons |
| `--charts-zoom-button-color`, `--charts-zoom-button-background` | foreground, `none` | Buttons |

## Tooltip

| Variable | Default |
|---|---|
| `--charts-tooltip-background`, `--charts-tooltip-color` | dark or light surface of the theme |
| `--charts-tooltip-title-color` | accent. Follows the text color when only a background is set |
| `--charts-tooltip-border-color`, `--charts-tooltip-border-width` | accent mix, `1px` |
| `--charts-tooltip-radius` | `10px`, 0–28 |
| `--charts-tooltip-padding` | `8px 10px` |
| `--charts-tooltip-shadow` | `0 12px 28px rgba(0, 0, 0, 0.35)` |
| `--charts-tooltip-min-width`, `--charts-tooltip-max-width` | `110px`, `260px` |
| `--charts-tooltip-font-family`, `--charts-tooltip-size` | chart font, `0.78rem` |
| `--charts-tooltip-title-weight` | `650` |
| `--charts-tooltip-dot-size`, `--charts-tooltip-dot-radius` | `7px`, `50%` |
| `--charts-tooltip-layer` | `80`, the `z-index` |

The tooltip is one element at the end of `body`. The chart that opens it hands its values over, so set these on the chart or a parent like all others.

## How colors reach the parts

Series variables apply while that chart is inside `render`. They do not recolor a sibling.

Legend dots are CSS references to the card's resolved colors (`--cc-series-N`, `--cc-good`, `--cc-bad`), so a change recolors the legend, the canvas, and the next tooltip together.

A label painted on a colored mark (heat cell, treemap tile, funnel step) picks dark or light text from the contrast with that mark. It has no variable.

## Which slot a chart uses

A chart with several series gives series 1 to `series-1`, series 2 to `series-2`, and so on. After the eighth it starts over. A chart with one mark per row (pie, treemap, horizontal bar) counts the rows the same way. A row with its own `color` uses that instead.

Charts with one fixed series or a fixed pair:

| Slot | Charts |
|---|---|
| `series-1` | Area, lollipop, histogram, error bar, control, matrix, cohort, 2D histogram, contour, polar line, radial histogram, barcode, beeswarm, ternary, bullet, spark bullet, progress ring, pictogram, arc diagram links, connected scatter, pareto bars, positive horizon bands, price line of the volume profile |
| `series-2` | Dot plot, hexbin, spark range |
| `series-3` | Step area |
| `series-5` | Icon array |
| `series-6` | CDF, spark donut |
| `series-7` | Step line, density, KPI, spark bar, cycle plot, regression dots |
| `series-8` | Spiral |
| `series-3` and `series-4` | Waterfall and diverging bar: up and down. Waterfall totals use `series-7`. Dumbbell: end and start |
| `series-7` and `series-8` | Range area: range and value |
| `series-7` and `series-4` | Range plot: low and high end |
| `series-7` and `series-6` | Population pyramid: left and right |
| `series-1` and `series-5` | Pareto: bars and running share. Histogram with normal curve: bars and curve |
| `series-1` and `series-6` | Venn and Euler |
| `series-5` into `series-4` | Gradient bar |
| `heat-low`, `heat-mid`, `heat-high` | Heatmap, 1D heatmap |
| `good` and `bad` | Candles, OHLC, Heikin-Ashi, Renko, Kagi, point and figure, volume profile, win/loss, tornado, correlogram, sparkline, stat card, status list |

## What they do not change

- Dots of scatter, strip, and similar charts keep the size their data gives them.
- A class toggled on an element between the container and `<html>` is read. An inline style there is not. Put it on the container, or call `chart.restyle()`.

## Examples

Global:

```css
:root {
  --charts-primary: #0f766e;
  --charts-font-family: "IBM Plex Mono", ui-monospace, sans-serif;
}
```

One chart:

```html
<div style="--charts-series-1:#e07a3d; --charts-line-width:2px; --charts-background:#24180f">
  <!-- line chart container -->
</div>
```

Light page, dark chart: set `theme: "dark"` on that instance, or `--charts-background` and `--charts-foreground` on its container. The named theme still supplies anything you leave unset.

A full plate sets background, foreground, muted, grid, primary, good, bad, the eight series stops, line width, and the tooltip colors.
