# Charts and their rows

All 128 charts with one example row each. Pass an array of such rows as `data` or to `setData`.

Every row may also have:

- `label`: the name on the axis, in the tooltip, and in the legend. `category` and `name` work too. Without one, `x` is shown, then the row number.
- `color`: any CSS color except `var()`, for charts that draw one mark per row.

The last column says what you can click in the legend. See [Legend](guide.md#legend).

Rows are drawn in the order you pass them, evenly spaced along the axis. Scatter, bubble, and the other charts with two value axes place `x` by its number.

This file is generated with `npm run docs`.

## Time series

| Chart | Class | Row | Legend |
|---|---|---|---|
| Area Chart | `AreaChart` | `{ x: 31, y: 48.7 }`. `value` works in place of `y`. |  |
| Multi-Series Line | `LineChart` | `{ label: "P8", values: [98, 138, 65] }`. A row with `y` or `value` and no `values` is one series. | Series |
| Smooth Trend Lines | `SmoothLineChart` | `{ label: "Dec", values: [783, 1412, 648] }`. | Series |
| Layered Area | `LayeredAreaChart` | `{ label: "Sun", values: [450, 285, 74] }`. | Series |
| Candlestick | `CandleChart` | `{ o: 99.7, h: 102, l: 95.4, c: 97.9 }`. `label`, `x`, or a `Date` in `x` puts labels on the axis. | Up, Down |
| Stacked Area Chart | `StackedAreaChart` | `{ x: 10, values: [25, 27, 43] }`. | Series |
| Stream Graph | `StreamGraphChart` | `{ x: 16, values: [5, 23, 25, 31] }`. | Series |
| Step Line Chart | `StepLineChart` | `{ x: 12, y: 37.2 }`. |  |
| Spiral Plot | `SpiralPlotChart` | `{ x: 52, y: 10 }`. |  |
| Small Multiples | `SmallMultiplesChart` | `{ label: "Region 6", values: [71.5, 69.4, 69, 71, …] }`. Each panel has its own scale. |  |
| OHLC Chart | `OHLCChart` | `{ o: 90.2, h: 94.2, l: 89.2, c: 92 }`. `label`, `x`, or a `Date` in `x` puts labels on the axis. | Up, Down |
| Horizon Chart | `HorizonChart` | `{ x: 80, y: 11 }`. |  |
| Control Chart | `ControlChart` | `{ x: 24, y: 47.5 }`. `mean`, `sigma`, and `limits` (default 3) fix the lines. |  |
| Cycle Plot | `CyclePlotChart` | `{ label: "Dec", values: [34, 39, 42, 45] }`. |  |
| Dual-Axis Line | `DualAxisLineChart` | `{ label: "Aug", values: [1348, 3] }`. | Left axis, Right axis |
| 100% Stacked Area | `PercentStackedAreaChart` | `{ label: "Aug", values: [46, 16, 39] }`. | Series |
| Cohort Retention | `CohortRetentionChart` | `{ cohort: "Week 6", period: 0, value: 100 }`. `value` is a share of `max` (default 100). |  |
| Price / Volume | `PriceVolumeChart` | `{ o: 102.4, h: 106.2, l: 99.7, c: 102.2, volume: 53.4 }`. The same rows as candles, with `volume`. | Up, Down |
| Range Area Chart | `RangeAreaChart` | `{ x: 16, value: 48, low: 32, high: 57 }`. | Range, Value |
| Step Area Chart | `StepAreaChart` | `{ x: 12, y: 29.6 }`. |  |
| Heikin-Ashi | `HeikinAshiChart` | `{ o: 94.5, h: 94.8, l: 90.8, c: 93.9 }`. `label`, `x`, or a `Date` in `x` puts labels on the axis. |  |
| Renko | `RenkoChart` | `{ price: 162.7 }`. `c`, `y`, and `value` work in place of `price`. `brickSize` sets the brick. |  |
| Kagi | `KagiChart` | `{ price: 98 }`. `c`, `y`, and `value` work in place of `price`. `reversal` sets the turn. | Yang (thick), Yin (thin) |
| Point and Figure | `PointFigureChart` | `{ price: 58.8 }`. `c`, `y`, and `value` work in place of `price`. `boxSize` and `reversal` set the boxes. | X rising, O falling |

## Comparison

| Chart | Class | Row | Legend |
|---|---|---|---|
| Grouped Bar | `GroupedBarChart` | `{ label: "Jun", values: [57, 152, 168, 186] }`. | Series |
| Gradient Bar | `GradientBarChart` | `{ label: "C16", value: 2224 }`. |  |
| Stacked Bar | `StackedBarChart` | `{ x: 10, values: [619, 422, 1063] }`. Negative values stack down from zero. | Series |
| Horizontal Bar | `HorizontalBarChart` | `{ label: "Referral", value: 74360 }`. |  |
| Lollipop Chart | `LollipopChart` | `{ label: "Item 8", value: 69 }`. |  |
| Bullet Chart | `BulletChart` | `{ label: "Retention", value: 63, target: 69, max: 100 }`. `max` is optional. `target` too. | Measure, Target |
| Dot Plot | `DotPlotChart` | `{ label: "Region 6", value: 19 }`. |  |
| Dumbbell Chart | `DumbbellChart` | `{ label: "Item 6", values: [22, 33] }`. | Before, After |
| Waterfall Chart | `WaterfallChart` | `{ label: "Churn", value: -28 }` and `{ label: "End", total: true }`. `value` is a change. `total: true` draws a full bar, with its own `value` or the running sum. | Increase, Decrease, Total |
| Slope Chart | `SlopeChart` | `{ label: "Item 6", values: [74, 34] }`. |  |
| Range Plot | `RangePlotChart` | `{ label: "City 6", low: 26, high: 69 }`. |  |
| Population Pyramid | `PopulationPyramidChart` | `{ label: "70+", values: [25, 45] }`. | Male, Female |
| Funnel Chart | `FunnelChart` | `{ label: "Renewals", value: 98 }`. |  |
| Marimekko Chart | `MarimekkoChart` | `{ label: "West", values: [66, 60, 38] }`. `width` replaces the row total as column width. | Series |
| Diverging Bar Chart | `DivergingBarChart` | `{ label: "Jun", value: -24.5 }`. | Negative, Positive |
| Pyramid Chart | `PyramidChart` | `{ label: "Operations", value: 82 }`. |  |
| Bump Chart | `BumpChart` | `{ label: "Team E", ranks: [1, 1, 1, 2, …] }`. Rank 1 is at the top. `categories` names the periods. | Rows |
| Bump Area Chart | `BumpAreaChart` | `{ label: "Direct", values: [17, 27, 30, 15, …] }`. `categories` names the periods. | Rows |
| Gantt Chart | `GanttChart` | `{ label: "Launch", start: 25, end: 30 }`. `start` and `end` may be numbers, `Date` objects, or ISO dates. |  |
| Barcode Chart | `BarcodeChart` | `{ value: 65.9 }`. |  |
| Pareto Chart | `ParetoChart` | `{ label: "Other", value: 17 }`. | Value, Running share |
| Timeline Chart | `TimelineChart` | `{ label: "IPO", date: "2026-10-05" }`. Or a number in `t`. |  |
| 100% Stacked Bar | `PercentStackedBarChart` | `{ label: "Aug", values: [31, 33, 23] }`. | Series |
| Likert Scale Chart | `LikertChart` | `{ label: "Would recommend", values: [8, 16, 27, 37, …] }`. | Strongly disagree, Disagree, Neutral, Agree, Strongly agree |
| Tornado Chart | `TornadoChart` | `{ label: "FX", down: 9, up: 13 }`. |  |

## Composition

| Chart | Class | Row | Legend |
|---|---|---|---|
| Donut Chart | `DonutChart` | `{ label: "Support", value: 185 }`. | Rows |
| Distribution Rose | `RoseChart` | `{ label: "Print", value: 2 }`. | Rows |
| Pie Chart | `PieChart` | `{ label: "Referral", value: 158 }`. | Rows |
| Waffle Chart | `WaffleChart` | `{ label: "Savings", value: 232 }`. | Rows |
| Treemap | `TreemapChart` | `{ label: "Other", value: 84 }`. |  |
| Sunburst Chart | `SunburstChart` | `{ id: "Shop" }` and `{ id: "Invoices", parent: "Shop", value: 12 }`. Or nested `children`. Any depth. |  |
| Semicircle Donut | `SemicircleDonutChart` | `{ label: "Tools", value: 34 }`. | Rows |
| Pictogram | `PictogramChart` | `{ label: "Returned", value: 63 }`. |  |
| Circular Treemap | `CircularTreemapChart` | `{ label: "Africa", children: [{ label: "Africa 1", value: 8 }, { label: "Africa 2", value: 15 }, { label: "Africa 3", value: 11 }, { label: "Africa 4", value: 31 }, …] }`. Or `id` and `parent`. Two levels. | Groups |
| Icicle Chart | `IcicleChart` | `{ id: "b2", parent: "b", label: "B2", value: 10 }`. A parent is as wide as its children. |  |

## Radial

| Chart | Class | Row | Legend |
|---|---|---|---|
| Radial Gauge | `GaugeChart` | `{ label: "Blocked", value: 5 }`. Each row is an arc. `max` sets the full circle, `caption` the text in the center. | Rows |
| Radial Bar Chart | `RadialBarChart` | `{ label: "Team 5", value: 23 }`. | Rows |
| Radar Chart | `RadarChart` | `{ label: "Model B", values: [60, 23, 34, 84, …] }`. `categories` names the axes. | Rows |
| Radial Histogram | `RadialHistogramChart` | `{ label: "338°", value: 64 }`. |  |
| Polar Stacked Bar | `PolarStackedBarChart` | `{ label: "Sun", values: [11, 7, 23] }`. | Series |
| Polar Line Chart | `PolarLineChart` | `{ label: "23h", value: 29 }`. |  |

## Distribution

| Chart | Class | Row | Legend |
|---|---|---|---|
| Bubble Chart | `BubbleChart` | `{ x: 34.7, y: 53.9, size: 87, group: "Group A", label: "Item 22" }`. `group` is optional. Bubble area follows `size`. | Groups |
| Heatmap | `HeatmapChart` | `{ row: "Sun", column: "Dec", value: 11 }`. |  |
| Quadrant Chart | `QuadrantChart` | `{ x: 23.9, y: 71.2, label: "Item 18" }`. |  |
| Parallel Coordinates | `ParallelCoordsChart` | `{ label: "Model 7", values: [200, 220, 30000, 5.1, …] }`. `categories` names the axes. |  |
| Scatter Plot | `ScatterPlotChart` | `{ x: 90.8, y: 52.3, group: "Group C" }`. `group` and `label` are optional. | Groups |
| Connected Scatter | `ConnectedScatterChart` | `{ label: "Step 12", x: 68.2, y: 50.4 }`. |  |
| Histogram | `HistogramChart` | `{ value: 48.7 }`. Raw rows are binned (`bins`). Rows with `label` and `count` are ready-made bins. |  |
| Box Plot | `BoxPlotChart` | `{ label: "Central", values: [67.3, 76, 58.3, 72.6, …] }`. Or ready-made `min`, `q1`, `median`, `q3`, `max`. |  |
| Strip Plot | `StripPlotChart` | `{ category: "West", value: 53.8 }`. |  |
| Ridgeline Plot | `RidgelineChart` | `{ label: "Sat", values: [29, 58, 77, 71, …] }`. Or a ready-made `curve` per row. |  |
| Violin Plot | `ViolinPlotChart` | `{ label: "West", values: [30, 45, 40, 71, …] }`. |  |
| Density Plot | `DensityPlotChart` | `{ value: 65.4 }`. Or a ready-made curve as `x` and `y`. |  |
| Beeswarm Chart | `BeeswarmChart` | `{ value: 64.9 }`. |  |
| Calendar Heatmap | `CalendarHeatmapChart` | `{ date: "2026-11-29", value: 7 }`. Or `week` and `day` from 0. `date` may be a `Date`. |  |
| Matrix | `MatrixChart` | `{ row: "Fri", column: "Evening", value: 79 }`. |  |
| Categorical Scatter | `CategoricalScatterChart` | `{ category: "Q4", value: 36.1 }`. |  |
| Hexagonal Binning | `HexbinChart` | `{ x: 52.8, y: 54.3 }`. |  |
| Contour Plot | `ContourPlotChart` | `{ x: 53.6, y: 55.2 }`. `weight` counts a row more than once. |  |
| Jitter Plot | `JitterPlotChart` | `{ category: "High", value: 47.4 }`. |  |
| 1D Heatmap | `OneDimHeatmapChart` | `{ x: 40, value: 68 }`. |  |
| Regression Plot | `RegressionScatterChart` | `{ x: 92, y: 100 }`. |  |
| Scatter Matrix | `ScatterMatrixChart` | `{ width: 3.2, height: 5.3, weight: 63 }`. Every numeric field, up to six. `columns` picks them. |  |
| Ternary Plot | `TernaryPlotChart` | `{ values: [49, 7, 89] }`. |  |
| CDF Plot | `CDFChart` | `{ value: 56.6 }`. Or a ready-made curve as `x` and `cum` in percent. |  |
| Box + Strip Combo | `BoxStripComboChart` | `{ category: "C", value: 80.5 }`. |  |
| Histogram + Normal Fit | `HistogramNormalChart` | `{ value: 36.1 }`. Raw rows are binned (`bins`). Rows with `label` and `count` are ready-made bins. | Frequency, Normal fit |
| Bubble Timeline | `BubbleTimelineChart` | `{ x: 30, category: "Product", size: 23 }`. |  |
| 2D Histogram | `Hist2DChart` | `{ x: 24.9, y: 37.6 }`. |  |
| Error Bar | `ErrorBarChart` | `{ label: "S8", value: 67, low: 57, high: 77 }`. Or `value` and `error`. |  |
| Correlogram | `CorrelogramChart` | `{ a: 25, b: 21, c: 30.5, d: 3 }`. Every numeric field. |  |
| Volume Profile | `VolumeProfileChart` | `{ o: 101, h: 102.2, l: 97.6, c: 99.4, volume: 92.4 }`. `price` and `volume` are enough. `bins` and `valueArea` are options. | Up volume, Down volume, Point of control |

## Widgets

| Chart | Class | Row | Legend |
|---|---|---|---|
| KPI Summary | `KpiChart` | `{ label: "Week 8", y: 28 }`. `figures` replaces the three numbers above the trend. |  |
| Sparkline | `SparklineChart` | `{ x: 24, y: 36.8 }`. |  |
| Spark Bar | `SparkBarChart` | `{ x: 20, y: 35 }`. |  |
| Win / Loss | `WinLossChart` | `{ win: false }`. Or `value`: above zero is a win. |  |
| Progress Ring | `ProgressRingChart` | `{ label: "Goal completion", value: 25 }`. |  |
| Progress Bars | `ProgressBarListChart` | `{ label: "Seats", value: 49 }`. |  |
| Stat Card | `TrendStatCardChart` | `{ x: 20, y: 1214.5 }`. |  |
| Icon Chart | `IconChart` | `{ label: "Product E", value: 32 }`. |  |
| Word Cloud | `WordCloudChart` | `{ label: "Flow", value: 45 }`. |  |
| Table Chart | `TableChart` | `{ label: "Zeta", value: 476 }`. |  |
| Icon Array | `IconArrayChart` | `{ label: "Returned", value: 64 }`. |  |
| Spark Bullet | `SparkBulletChart` | `{ label: "Quota", value: 44, target: 63 }`. |  |
| Spark Donut | `SparkDonutChart` | `{ label: "Goal completion", value: 59 }`. |  |
| Spark Candles | `SparkCandlestickChart` | `{ o: 100.4, h: 105.2, l: 97.5, c: 102.5 }`. |  |
| Spark Heat Strip | `SparkHeatStripChart` | `{ value: 36 }`. |  |
| Spark Range | `SparkRangeChart` | `{ x: 20, y: 52.7 }`. |  |
| Spark Combo | `SparkComboChart` | `{ x: 16, values: [23, 57] }`. | Bars, Line |
| Sparkline Table | `SparklineTableChart` | `{ label: "Latency", values: [36.1, 33.8, 36.5, 36.3, …] }`. |  |
| KPI Grid | `KpiGridChart` | `{ label: "Refunds", value: 742, delta: -10 }`. |  |
| Status List | `StatusListChart` | `{ label: "CDN", status: "fail" }`. `ok`, `fail`, or any other word for a warning. |  |
| Comparison Bars | `ComparisonBarsMiniChart` | `{ label: "Fri", values: [63.5, 76.3] }`. | Previous, Current |
| Multi-Ring Progress | `MultiRingProgressChart` | `{ label: "Disk", value: 78 }`. | Rows |

## Flow

| Chart | Class | Row | Legend |
|---|---|---|---|
| Node Graph | `NodeGraphChart` | `{ id: "Ledger", group: "Money" }` and `{ source: "Orders", target: "Mail" }`. A row with `source` and `target` is a link. A row with `id` describes a node and is optional. | Groups |
| Arc Diagram | `ArcDiagramChart` | `{ source: "Finn", target: "Dan", value: 34 }`. |  |
| Sankey Diagram | `SankeyChart` | `{ source: "Referral", target: "Newsletter", value: 19 }`. |  |
| Circle Packing | `CirclePackingChart` | `{ label: "Beta", value: 28 }`. |  |
| Chord Diagram | `ChordDiagramChart` | `{ source: "Design", target: "Ops", value: 22 }`. |  |
| Venn Diagram | `VennDiagramChart` | `{ region: "ab", label: "Both", value: 25 }`. `ab` is the overlap. `series` names the sets. | A, B |
| Tree Diagram | `TreeDiagramChart` | `{ id: "CEO" }` and `{ id: "US", parent: "Sales" }`. Or nested `children`. |  |
| Dendrogram | `DendrogramChart` | `{ id: "J6", height: 6, parent: "J7" }` and `{ id: "J7", height: 7 }`. `height` is where a cluster joins. Without it the joins are evenly spaced. |  |
| Euler Diagram | `EulerDiagramChart` | `{ region: "ab", label: "Both", value: 10 }`. `ab` is the overlap. Areas follow the values. | A, B |
| Alluvial Diagram | `AlluvialChart` | `{ stage: 1, source: "Free", target: "Churned", value: 25 }`. `stage` 0 links the first two columns, 1 the next two. |  |

## Not included

- **Maps.** A map needs shapes, a projection, and a hit test for polygons. A scatter of longitude and latitude is not a map.
- **3D.** The library draws on Canvas 2D.
- **Zoom on every chart.** `zoom` works where rows have an order along x. For the others, slice the rows.
- **Statistics beyond the basics.** Histogram, density, box plot, control limits, and regression are computed from raw rows. For other models, compute the points and pass them to a line or scatter chart.
