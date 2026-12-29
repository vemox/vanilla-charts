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

Kit manifest: f4c86102e815
Boundary test: 26 December 2026, passes. A planted import made it fail.

## This pass

The chrome is centered on a 90rem frame and themed only with `--dk-*`. The speed guide shows one line chart at 1k, 10k, 100k, 1mil, 10mil, 100mil and 1billion. Timings under the chart are measured in this browser. One billion rows may report “Not enough memory” and return to the last size that fitted. X-ray reads the chart, not the shell. Library source was not edited. Not verified: Firefox, Safari, and a physical phone.
