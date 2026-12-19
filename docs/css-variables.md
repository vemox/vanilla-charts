# CSS variables

Prefix: `--charts-`. Unset variables leave the active light or dark theme alone. A value is read from the chart card, so a rule on a parent or on the container is inherited, and two charts on one page can differ.

Do not set `--charts-*` on `.cc-chart` in the library stylesheet. That would block inheritance. The card sets `--cc-*` after resolving colors, which is what the chrome reads.

Any color the browser accepts works: hex, `rgb()`, `hsl()`, named colors, `var()`, and also `oklch()`, `lab()`, and `color()`, which are converted to sRGB. A value the browser rejects is ignored and the theme stays. A font family containing `;`, `{`, `}`, or `<` is ignored. Lengths are parsed as numbers and clamped.

`getComputedStyle` runs when the chart is first drawn and when `style` or `class` changes on the container, the card, or the document element. It does not run on every frame.

## What actually changes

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
| `--charts-marker` | theme marker | Charts that read `theme.marker` |
| `--charts-font-family` | Instrument Sans stack | Card and canvas text. Rejects `;{}<>` |
| `--charts-font-size` | theme size (11) | Canvas font, clamped 8–28. Headline numbers scale with it |
| `--charts-font-weight` | 400 | Canvas font, clamped 100–900 |
| `--charts-track-color` | 8% of foreground | Unfilled part of a ring, bar, icon array, or empty cell |
| `--charts-highlight-color` | 14% of foreground | Wash over a hovered wedge, segment, or table row. Value area in the volume profile |
| `--charts-heat-low` | `#22548c` | Heatmap and 1D heatmap, below a third |
| `--charts-heat-mid` | `#22c5b4` | Same, middle third |
| `--charts-heat-high` | `#fbbf24` | Same, top third |
| `--charts-line-width` | 2 | Series strokes. A chart with a finer or bolder default scales with it. Clamped 0.5–8 |
| `--charts-point-radius` | 3.5 | Line markers when the series is short, and error-bar dots. `0` hides the idle markers |
| `--charts-bar-radius` | 4 | Bar corners in every bar chart, still capped by `fitRadius` |
| `--charts-grid-width` | 1 | `drawGrid` width. Clamped 0.5–4 |
| `--charts-series-1` … `--charts-series-8` | palette stop `a` | That series, on the chart currently drawing |
| `--charts-series-N-end` | same as the start | Gradient end for that series |
| `--charts-tooltip-background` | dark glass | Tooltip surface, if the color is safe |
| `--charts-tooltip-color` | light text | Tooltip text |
| `--charts-tooltip-title-color` | accent | Tooltip heading. Follows the tooltip color when only a background is set |
| `--charts-tooltip-border-color` | accent mix | Tooltip border |
| `--charts-tooltip-radius` | 10px | Tooltip corner |
| `--charts-tooltip-padding` | `8px 10px` | Tooltip padding. DOM only |
| `--charts-border-color` | card hairline | Card border. DOM only |
| `--charts-border-width` | 1px | Card border. DOM only |
| `--charts-border-radius` | 14px | Card corner. DOM only |

Series variables apply while that chart is inside `render`. They do not recolor a sibling.

Legend dots are CSS references to the card's resolved colors (`--cc-series-N`, `--cc-good`, `--cc-bad`), so a change recolors the legend, the canvas, and the next tooltip together.

A label painted on a colored mark (heat cell, treemap tile, funnel step) picks dark or light text from the contrast with that mark. It has no variable.

## Which slot a chart uses

A chart with several series gives series 1 to `series-1`, series 2 to `series-2`, and so on. After the eighth it starts over. A chart with one mark per row (pie, treemap, horizontal bar) counts the rows the same way. A row with its own `color` uses that instead.

Charts with one fixed series or a fixed pair:

| Slot | Charts |
|---|---|
| `series-1` | Area, lollipop, histogram, error bar, control, matrix, cohort, 2D histogram, polar line, barcode, beeswarm, ternary, bullet, spark bullet, progress ring, pareto bars, positive horizon bands, price line of the volume profile |
| `series-2` | Dot plot, hexbin, spark range |
| `series-3` | Step area, sparkline, pictogram |
| `series-4` | Cycle plot |
| `series-5` | Icon array |
| `series-6` | Connected scatter, CDF, spark donut |
| `series-7` | Step line, density, KPI, spark bar, regression dots |
| `series-8` | Spiral |
| `series-3` and `series-4` | Waterfall and diverging bar: up and down. Waterfall totals use `series-7`. Dumbbell: end and start |
| `series-7` and `series-8` | Range area: range and value |
| `series-7` and `series-6` | Population pyramid: left and right |
| `series-1` and `series-6` | Venn and Euler |
| `series-5` into `series-4` | Gradient bar |
| `heat-low`, `heat-mid`, `heat-high` | Heatmap, 1D heatmap |
| `good` and `bad` | Candles, OHLC, Heikin-Ashi, Renko, Kagi, point and figure, volume profile, win/loss, tornado, correlogram, stat card |

## What they do not change

- There is no animation-duration variable. The loop follows `prefers-reduced-motion`.
- `--charts-point-radius` reaches line markers and error-bar dots. Other dots keep their size.
- `--charts-line-width` does not touch candle wicks, box whiskers, or bubble outlines.
- A class toggled on an element between the container and `<html>` is not observed. Put it on `<html>` or the container, or call `chart.setTheme(...)` after the change.

`test/literals.test.mjs` fails `npm test` if a chart file gains a literal color or a hard-coded font.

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
<div style="--charts-series-1:#e07a3d; --charts-line-width:3px; --charts-background:#24180f">
  <!-- line chart container -->
</div>
```

Light page, dark chart: set `theme: "dark"` on that instance, or `--charts-background` and `--charts-foreground` on its container. The named theme still supplies anything you leave unset.

A full plate sets background, foreground, muted, grid, primary, good, bad, the eight series stops, line width, and the tooltip colors.
