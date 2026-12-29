# Docs state

Role: vanilla-charts
Rule: only this repository's own components. Nothing from the other library.
Current phase: 6, done
Next step: compare again when the new design is live on the other site

## Old addresses

| Old | New | State |
|---|---|---|
| `index.html#chart-<key>` | `#/charts/<id>` | all 128 open |
| `index.html#charts` | `#/charts/line` | opens |
| `index.html#legend`, `#speed` | `#/guides/legend`, `#/guides/speed` | opens |
| `index.html#theming`, `#use` | `#/guides/css-variables`, `#/guides/guide` | opens |
| `docs.html#<document>/<heading>` | `#/guides/<document>/<heading>` | all 39 headings open |
| `docs.html#changelog` | `#/changelog` | opens |
| `studio.html#style=<code>` | `#/studio/<code>` | three styles compared, every value kept |

## Features of the old site

| Feature | Now |
|---|---|
| Row picker up to 100 million, benchmark | Guide "Speed" |
| Legend demo with streaming | Guide "Legend selection" |
| Chart in a dialog | A page for each chart |
| Motion button in the header | Studio, Charts, Motion |
| "Stream data", "New data" and sort order in the gallery | Dropped |
| Studio: drafts, saved styles, undo, import, export, links | Kept |

## Decisions

- The published library is unchanged, so the version stays 0.1.5.
- Tailwind is no longer needed and was removed. The kit is plain CSS.
- Size of one line chart is measured in each site build.

## Not verified

Firefox, Safari, a real phone, a screen reader. The parity check ran against the prototype of the other site, because its repository does not hold the new design yet.

Kit manifest: 69109ba421e8
Boundary test: 26 December 2026, passes. A planted import made it fail.

## This pass

The landing page shows the same line chart as the speed guide, with the 1k, 10k, 100k, 1mil, 10mil, 100mil and 1billion choices. It starts at one thousand rows. The speed guide still starts at one million. Timings under the chart are measured in this browser. One billion rows may report “Not enough memory” and return to the last size that fitted.

The landing opens with the claim, then the line chart from one thousand rows to one billion, then the install command for npm, pnpm, yarn, bun and deno. That chart is centred. The speed guide shows the measured times and a button to run the same test in this browser. It does not show the size chart. The colour control is one switch, light or dark. The first visit with no stored choice takes the system look once and then keeps that choice. It does not follow the operating system after that. There is no X-ray control and no sister-library band. Theme studio uses the same left and right inset as the header, a wider token panel, and phone frames for several device sizes. The docs frame is 110rem. The footer word is vemox.

Library source was not edited. Not verified: Firefox, Safari, and a physical phone.
