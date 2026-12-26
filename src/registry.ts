import type { RegistryEntry } from "./types.ts";
import { AreaChart } from "./charts/area-chart.ts";
import { LineChart } from "./charts/line-chart.ts";
import { SmoothLineChart } from "./charts/smooth-line-chart.ts";
import { LayeredAreaChart } from "./charts/layered-area-chart.ts";
import { GroupedBarChart } from "./charts/grouped-bar-chart.ts";
import { GradientBarChart } from "./charts/gradient-bar-chart.ts";
import { StackedBarChart } from "./charts/stacked-bar-chart.ts";
import { HorizontalBarChart } from "./charts/horizontal-bar-chart.ts";
import { DonutChart } from "./charts/donut-chart.ts";
import { GaugeChart } from "./charts/gauge-chart.ts";
import { RoseChart } from "./charts/rose-chart.ts";
import { BubbleChart } from "./charts/bubble-chart.ts";
import { CandleChart } from "./charts/candle-chart.ts";
import { HeatmapChart } from "./charts/heatmap-chart.ts";
import { KpiChart } from "./charts/kpi-chart.ts";
import { NodeGraphChart } from "./charts/node-graph-chart.ts";
import { PieChart } from "./charts/pie-chart.ts";
import { LollipopChart } from "./charts/lollipop-chart.ts";
import { BulletChart } from "./charts/bullet-chart.ts";
import { DotPlotChart } from "./charts/dot-plot-chart.ts";
import { DumbbellChart } from "./charts/dumbbell-chart.ts";
import { WaterfallChart } from "./charts/waterfall-chart.ts";
import { SlopeChart } from "./charts/slope-chart.ts";
import { QuadrantChart } from "./charts/quadrant-chart.ts";
import { RadialBarChart } from "./charts/radial-bar-chart.ts";
import { ParallelCoordsChart } from "./charts/parallel-coords-chart.ts";
import { RangePlotChart } from "./charts/range-plot-chart.ts";
import { ScatterPlotChart } from "./charts/scatter-plot-chart.ts";
import { ConnectedScatterChart } from "./charts/connected-scatter-chart.ts";
import { WaffleChart } from "./charts/waffle-chart.ts";
import { PopulationPyramidChart } from "./charts/population-pyramid-chart.ts";
import { FunnelChart } from "./charts/funnel-chart.ts";
import { TreemapChart } from "./charts/treemap-chart.ts";
import { SunburstChart } from "./charts/sunburst-chart.ts";
import { MarimekkoChart } from "./charts/marimekko-chart.ts";
import { SemicircleDonutChart } from "./charts/semicircle-donut-chart.ts";
import { PictogramChart } from "./charts/pictogram-chart.ts";
import { StackedAreaChart } from "./charts/stacked-area-chart.ts";
import { StreamGraphChart } from "./charts/stream-graph-chart.ts";
import { StepLineChart } from "./charts/step-line-chart.ts";
import { HistogramChart } from "./charts/histogram-chart.ts";
import { BoxPlotChart } from "./charts/box-plot-chart.ts";
import { StripPlotChart } from "./charts/strip-plot-chart.ts";
import { ArcDiagramChart } from "./charts/arc-diagram-chart.ts";
import { SankeyChart } from "./charts/sankey-chart.ts";
import { CirclePackingChart } from "./charts/circle-packing-chart.ts";
import { RadarChart } from "./charts/radar-chart.ts";
import { RidgelineChart } from "./charts/ridgeline-chart.ts";
import { ViolinPlotChart } from "./charts/violin-plot-chart.ts";
import { DensityPlotChart } from "./charts/density-plot-chart.ts";
import { BeeswarmChart } from "./charts/beeswarm-chart.ts";
import { ChordDiagramChart } from "./charts/chord-diagram-chart.ts";
import { VennDiagramChart } from "./charts/venn-diagram-chart.ts";
import { TreeDiagramChart } from "./charts/tree-diagram-chart.ts";
import { CalendarHeatmapChart } from "./charts/calendar-heatmap-chart.ts";
import { SpiralPlotChart } from "./charts/spiral-plot-chart.ts";
import { SparklineChart } from "./charts/sparkline-chart.ts";
import { SparkBarChart } from "./charts/spark-bar-chart.ts";
import { WinLossChart } from "./charts/win-loss-chart.ts";
import { ProgressRingChart } from "./charts/progress-ring-chart.ts";
import { ProgressBarListChart } from "./charts/progress-bar-list-chart.ts";
import { TrendStatCardChart } from "./charts/trend-stat-card-chart.ts";
import { IconChart } from "./charts/icon-chart.ts";
import { MatrixChart } from "./charts/matrix-chart.ts";
import { SmallMultiplesChart } from "./charts/small-multiples-chart.ts";
import { WordCloudChart } from "./charts/word-cloud-chart.ts";
import { TableChart } from "./charts/table-chart.ts";
import { CategoricalScatterChart } from "./charts/categorical-scatter-chart.ts";
import { HexbinChart } from "./charts/hexbin-chart.ts";
import { ContourPlotChart } from "./charts/contour-plot-chart.ts";
import { DivergingBarChart } from "./charts/diverging-bar-chart.ts";
import { IconArrayChart } from "./charts/icon-array-chart.ts";
import { CircularTreemapChart } from "./charts/circular-treemap-chart.ts";
import { DendrogramChart } from "./charts/dendrogram-chart.ts";
import { EulerDiagramChart } from "./charts/euler-diagram-chart.ts";
import { PyramidChart } from "./charts/pyramid-chart.ts";
import { BumpChart } from "./charts/bump-chart.ts";
import { BumpAreaChart } from "./charts/bump-area-chart.ts";
import { GanttChart } from "./charts/gantt-chart.ts";
import { BarcodeChart } from "./charts/barcode-chart.ts";
import { OHLCChart } from "./charts/ohlc-chart.ts";
import { HorizonChart } from "./charts/horizon-chart.ts";
import { RadialHistogramChart } from "./charts/radial-histogram-chart.ts";
import { JitterPlotChart } from "./charts/jitter-plot-chart.ts";
import { OneDimHeatmapChart } from "./charts/one-dim-heatmap-chart.ts";
import { SparkBulletChart } from "./charts/spark-bullet-chart.ts";
import { SparkDonutChart } from "./charts/spark-donut-chart.ts";
import { SparkCandlestickChart } from "./charts/spark-candlestick-chart.ts";
import { SparkHeatStripChart } from "./charts/spark-heat-strip-chart.ts";
import { SparkRangeChart } from "./charts/spark-range-chart.ts";
import { SparkComboChart } from "./charts/spark-combo-chart.ts";
import { ParetoChart } from "./charts/pareto-chart.ts";
import { ControlChart } from "./charts/control-chart.ts";
import { RegressionScatterChart } from "./charts/regression-scatter-chart.ts";
import { TimelineChart } from "./charts/timeline-chart.ts";
import { CyclePlotChart } from "./charts/cycle-plot-chart.ts";
import { AlluvialChart } from "./charts/alluvial-chart.ts";
import { PolarStackedBarChart } from "./charts/polar-stacked-bar-chart.ts";
import { ScatterMatrixChart } from "./charts/scatter-matrix-chart.ts";
import { SparklineTableChart } from "./charts/sparkline-table-chart.ts";
import { KpiGridChart } from "./charts/kpi-grid-chart.ts";
import { StatusListChart } from "./charts/status-list-chart.ts";
import { ComparisonBarsMiniChart } from "./charts/comparison-bars-mini-chart.ts";
import { DualAxisLineChart } from "./charts/dual-axis-line-chart.ts";
import { PercentStackedBarChart } from "./charts/percent-stacked-bar-chart.ts";
import { PercentStackedAreaChart } from "./charts/percent-stacked-area-chart.ts";
import { TernaryPlotChart } from "./charts/ternary-plot-chart.ts";
import { CohortRetentionChart } from "./charts/cohort-retention-chart.ts";
import { CDFChart } from "./charts/cdf-chart.ts";
import { PriceVolumeChart } from "./charts/price-volume-chart.ts";
import { BoxStripComboChart } from "./charts/box-strip-combo-chart.ts";
import { HistogramNormalChart } from "./charts/histogram-normal-chart.ts";
import { RangeAreaChart } from "./charts/range-area-chart.ts";
import { StepAreaChart } from "./charts/step-area-chart.ts";
import { PolarLineChart } from "./charts/polar-line-chart.ts";
import { LikertChart } from "./charts/likert-chart.ts";
import { MultiRingProgressChart } from "./charts/multi-ring-progress-chart.ts";
import { BubbleTimelineChart } from "./charts/bubble-timeline-chart.ts";
import { IcicleChart } from "./charts/icicle-chart.ts";
import { TornadoChart } from "./charts/tornado-chart.ts";
import { Hist2DChart } from "./charts/hist2d-chart.ts";
import { ErrorBarChart } from "./charts/error-bar-chart.ts";
import { HeikinAshiChart } from "./charts/heikin-ashi-chart.ts";
import { RenkoChart } from "./charts/renko-chart.ts";
import { KagiChart } from "./charts/kagi-chart.ts";
import { PointFigureChart } from "./charts/point-figure-chart.ts";
import { VolumeProfileChart } from "./charts/volume-profile-chart.ts";
import { CorrelogramChart } from "./charts/correlogram-chart.ts";

/** Every chart with its name, class, category, and search words. Importing it loads all charts. */
export const CHART_REGISTRY: readonly RegistryEntry[] = [
  {
    key: "area",
    title: "Area Chart",
    file: "charts/area-chart.js",
    className: "AreaChart",
    category: "Time series",
    Ctor: AreaChart,
    summary: "One series with its volume under the line.",
  },
  {
    key: "line",
    title: "Multi-Series Line",
    file: "charts/line-chart.js",
    className: "LineChart",
    category: "Time series",
    Ctor: LineChart,
    summary: "One or more series. Keeps spikes at a million rows.",
  },
  {
    key: "smooth",
    title: "Smooth Trend Lines",
    file: "charts/smooth-line-chart.js",
    className: "SmoothLineChart",
    category: "Time series",
    Ctor: SmoothLineChart,
    summary: "Series as curves through every point.",
  },
  {
    key: "layered",
    title: "Layered Area",
    file: "charts/layered-area-chart.js",
    className: "LayeredAreaChart",
    category: "Time series",
    Ctor: LayeredAreaChart,
    summary: "Series in front of each other, not stacked.",
  },
  {
    key: "grouped",
    title: "Grouped Bar",
    file: "charts/grouped-bar-chart.js",
    className: "GroupedBarChart",
    category: "Comparison",
    Ctor: GroupedBarChart,
    summary: "Several series side by side in each group.",
  },
  {
    key: "gradbar",
    title: "Gradient Bar",
    file: "charts/gradient-bar-chart.js",
    className: "GradientBarChart",
    category: "Comparison",
    Ctor: GradientBarChart,
    summary: "One value per category, shaded across the ranking.",
  },
  {
    key: "stacked",
    title: "Stacked Bar",
    file: "charts/stacked-bar-chart.js",
    className: "StackedBarChart",
    category: "Comparison",
    Ctor: StackedBarChart,
    summary: "Series stacked into one total per step.",
  },
  {
    key: "hbar",
    title: "Horizontal Bar",
    file: "charts/horizontal-bar-chart.js",
    className: "HorizontalBarChart",
    category: "Comparison",
    Ctor: HorizontalBarChart,
    summary: "Ranked categories with room for long names.",
  },
  {
    key: "donut",
    title: "Donut Chart",
    file: "charts/donut-chart.js",
    className: "DonutChart",
    category: "Composition",
    Ctor: DonutChart,
    summary: "Parts of a whole, with the total in the middle.",
  },
  {
    key: "gauge",
    title: "Radial Gauge",
    file: "charts/gauge-chart.js",
    className: "GaugeChart",
    category: "Radial",
    Ctor: GaugeChart,
    summary: "A score with its segments around it.",
  },
  {
    key: "rose",
    title: "Distribution Rose",
    file: "charts/rose-chart.js",
    className: "RoseChart",
    category: "Composition",
    Ctor: RoseChart,
    summary: "Share as radius, in equal angles.",
  },
  {
    key: "bubble",
    title: "Bubble Chart",
    file: "charts/bubble-chart.js",
    className: "BubbleChart",
    category: "Distribution",
    Ctor: BubbleChart,
    summary: "Two values by position, a third by size.",
  },
  {
    key: "candle",
    title: "Candlestick",
    file: "charts/candle-chart.js",
    className: "CandleChart",
    category: "Time series",
    Ctor: CandleChart,
    summary: "Open, high, low, and close per period.",
  },
  {
    key: "heatmap",
    title: "Heatmap",
    file: "charts/heatmap-chart.js",
    className: "HeatmapChart",
    category: "Distribution",
    Ctor: HeatmapChart,
    summary: "A value per weekday and month.",
  },
  {
    key: "kpi",
    title: "KPI Summary",
    file: "charts/kpi-chart.js",
    className: "KpiChart",
    category: "Widgets",
    Ctor: KpiChart,
    summary: "Today, week, and month over a trend.",
  },
  {
    key: "nodegraph",
    title: "Node Graph",
    file: "charts/node-graph-chart.js",
    className: "NodeGraphChart",
    category: "Flow",
    Ctor: NodeGraphChart,
    summary: "A network that settles by force.",
  },
  {
    key: "pie",
    title: "Pie Chart",
    file: "charts/pie-chart.js",
    className: "PieChart",
    category: "Composition",
    Ctor: PieChart,
    summary: "A few parts of one whole.",
  },
  {
    key: "lollipop",
    title: "Lollipop Chart",
    file: "charts/lollipop-chart.js",
    className: "LollipopChart",
    category: "Comparison",
    Ctor: LollipopChart,
    summary: "A bar chart reduced to a stem and a dot.",
  },
  {
    key: "bullet",
    title: "Bullet Chart",
    file: "charts/bullet-chart.js",
    className: "BulletChart",
    category: "Comparison",
    Ctor: BulletChart,
    summary: "A measure against its target and three bands.",
  },
  {
    key: "dotplot",
    title: "Dot Plot",
    file: "charts/dot-plot-chart.js",
    className: "DotPlotChart",
    category: "Comparison",
    Ctor: DotPlotChart,
    summary: "One dot per category on a shared scale.",
  },
  {
    key: "dumbbell",
    title: "Dumbbell Chart",
    file: "charts/dumbbell-chart.js",
    className: "DumbbellChart",
    category: "Comparison",
    Ctor: DumbbellChart,
    summary: "Two values per item, joined to show the gap.",
  },
  {
    key: "waterfall",
    title: "Waterfall Chart",
    file: "charts/waterfall-chart.js",
    className: "WaterfallChart",
    category: "Comparison",
    Ctor: WaterfallChart,
    summary: "How gains and losses lead from start to end.",
  },
  {
    key: "slope",
    title: "Slope Chart",
    file: "charts/slope-chart.js",
    className: "SlopeChart",
    category: "Comparison",
    Ctor: SlopeChart,
    summary: "Change between two points in time, item by item.",
  },
  {
    key: "quadrant",
    title: "Quadrant Chart",
    file: "charts/quadrant-chart.js",
    className: "QuadrantChart",
    category: "Distribution",
    Ctor: QuadrantChart,
    summary: "Items placed in four fields by two scores.",
  },
  {
    key: "radialbar",
    title: "Radial Bar Chart",
    file: "charts/radial-bar-chart.js",
    className: "RadialBarChart",
    category: "Radial",
    Ctor: RadialBarChart,
    summary: "Progress per category in concentric arcs.",
  },
  {
    key: "parallel",
    title: "Parallel Coordinates",
    file: "charts/parallel-coords-chart.js",
    className: "ParallelCoordsChart",
    category: "Distribution",
    Ctor: ParallelCoordsChart,
    summary: "Many attributes per item, one axis each.",
  },
  {
    key: "rangeplot",
    title: "Range Plot",
    file: "charts/range-plot-chart.js",
    className: "RangePlotChart",
    category: "Comparison",
    Ctor: RangePlotChart,
    summary: "The span from low to high for each category.",
  },
  {
    key: "scatter",
    title: "Scatter Plot",
    file: "charts/scatter-plot-chart.js",
    className: "ScatterPlotChart",
    category: "Distribution",
    Ctor: ScatterPlotChart,
    summary: "Two values per point. Bins to the screen when dense.",
  },
  {
    key: "connscatter",
    title: "Connected Scatter",
    file: "charts/connected-scatter-chart.js",
    className: "ConnectedScatterChart",
    category: "Distribution",
    Ctor: ConnectedScatterChart,
    summary: "Two values that move together over time.",
  },
  {
    key: "waffle",
    title: "Waffle Chart",
    file: "charts/waffle-chart.js",
    className: "WaffleChart",
    category: "Composition",
    Ctor: WaffleChart,
    summary: "Shares as 100 countable squares.",
  },
  {
    key: "poppyramid",
    title: "Population Pyramid",
    file: "charts/population-pyramid-chart.js",
    className: "PopulationPyramidChart",
    category: "Comparison",
    Ctor: PopulationPyramidChart,
    summary: "Two groups mirrored over the same age bands.",
  },
  {
    key: "funnel",
    title: "Funnel Chart",
    file: "charts/funnel-chart.js",
    className: "FunnelChart",
    category: "Comparison",
    Ctor: FunnelChart,
    summary: "How many remain after every stage.",
  },
  {
    key: "treemap",
    title: "Treemap",
    file: "charts/treemap-chart.js",
    className: "TreemapChart",
    category: "Composition",
    Ctor: TreemapChart,
    summary: "Nested area, one rectangle per item.",
  },
  {
    key: "sunburst",
    title: "Sunburst Chart",
    file: "charts/sunburst-chart.js",
    className: "SunburstChart",
    category: "Composition",
    Ctor: SunburstChart,
    summary: "A hierarchy as rings from the center out.",
  },
  {
    key: "marimekko",
    title: "Marimekko Chart",
    file: "charts/marimekko-chart.js",
    className: "MarimekkoChart",
    category: "Comparison",
    Ctor: MarimekkoChart,
    summary: "Column width and segment height both carry a value.",
  },
  {
    key: "semidonut",
    title: "Semicircle Donut",
    file: "charts/semicircle-donut-chart.js",
    className: "SemicircleDonutChart",
    category: "Composition",
    Ctor: SemicircleDonutChart,
    summary: "Parts of a whole in half the height.",
  },
  {
    key: "pictogram",
    title: "Pictogram",
    file: "charts/pictogram-chart.js",
    className: "PictogramChart",
    category: "Composition",
    Ctor: PictogramChart,
    summary: "A count out of a hundred people.",
  },
  {
    key: "stackedarea",
    title: "Stacked Area Chart",
    file: "charts/stacked-area-chart.js",
    className: "StackedAreaChart",
    category: "Time series",
    Ctor: StackedAreaChart,
    summary: "Series stacked into a moving total.",
  },
  {
    key: "streamgraph",
    title: "Stream Graph",
    file: "charts/stream-graph-chart.js",
    className: "StreamGraphChart",
    category: "Time series",
    Ctor: StreamGraphChart,
    summary: "Stacked series around a floating center.",
  },
  {
    key: "stepline",
    title: "Step Line Chart",
    file: "charts/step-line-chart.js",
    className: "StepLineChart",
    category: "Time series",
    Ctor: StepLineChart,
    summary: "A value that holds until it changes.",
  },
  {
    key: "histogram",
    title: "Histogram",
    file: "charts/histogram-chart.js",
    className: "HistogramChart",
    category: "Distribution",
    Ctor: HistogramChart,
    summary: "How often values fall into each bin.",
  },
  {
    key: "boxplot",
    title: "Box Plot",
    file: "charts/box-plot-chart.js",
    className: "BoxPlotChart",
    category: "Distribution",
    Ctor: BoxPlotChart,
    summary: "Median, quartiles, and whiskers per group.",
  },
  {
    key: "stripplot",
    title: "Strip Plot",
    file: "charts/strip-plot-chart.js",
    className: "StripPlotChart",
    category: "Distribution",
    Ctor: StripPlotChart,
    summary: "Every raw value, grouped by category.",
  },
  {
    key: "arcdiagram",
    title: "Arc Diagram",
    file: "charts/arc-diagram-chart.js",
    className: "ArcDiagramChart",
    category: "Flow",
    Ctor: ArcDiagramChart,
    summary: "Links between items on one line.",
  },
  {
    key: "sankey",
    title: "Sankey Diagram",
    file: "charts/sankey-chart.js",
    className: "SankeyChart",
    category: "Flow",
    Ctor: SankeyChart,
    summary: "Flow between sources and targets, by width.",
  },
  {
    key: "circlepack",
    title: "Circle Packing",
    file: "charts/circle-packing-chart.js",
    className: "CirclePackingChart",
    category: "Flow",
    Ctor: CirclePackingChart,
    summary: "Items as circles that pack together.",
  },
  {
    key: "radar",
    title: "Radar Chart",
    file: "charts/radar-chart.js",
    className: "RadarChart",
    category: "Radial",
    Ctor: RadarChart,
    summary: "Several attributes per item, around a circle.",
  },
  {
    key: "ridgeline",
    title: "Ridgeline Plot",
    file: "charts/ridgeline-chart.js",
    className: "RidgelineChart",
    category: "Distribution",
    Ctor: RidgelineChart,
    summary: "Overlapping distributions, one ridge per group.",
  },
  {
    key: "violin",
    title: "Violin Plot",
    file: "charts/violin-plot-chart.js",
    className: "ViolinPlotChart",
    category: "Distribution",
    Ctor: ViolinPlotChart,
    summary: "The full shape of each distribution.",
  },
  {
    key: "density",
    title: "Density Plot",
    file: "charts/density-plot-chart.js",
    className: "DensityPlotChart",
    category: "Distribution",
    Ctor: DensityPlotChart,
    summary: "A smooth estimate of one distribution.",
  },
  {
    key: "beeswarm",
    title: "Beeswarm Chart",
    file: "charts/beeswarm-chart.js",
    className: "BeeswarmChart",
    category: "Distribution",
    Ctor: BeeswarmChart,
    summary: "Every value as a dot that avoids its neighbors.",
  },
  {
    key: "chord",
    title: "Chord Diagram",
    file: "charts/chord-diagram-chart.js",
    className: "ChordDiagramChart",
    category: "Flow",
    Ctor: ChordDiagramChart,
    summary: "Links between groups around a circle.",
  },
  {
    key: "venn",
    title: "Venn Diagram",
    file: "charts/venn-diagram-chart.js",
    className: "VennDiagramChart",
    category: "Flow",
    Ctor: VennDiagramChart,
    summary: "Two sets and what they share.",
  },
  {
    key: "treediagram",
    title: "Tree Diagram",
    file: "charts/tree-diagram-chart.js",
    className: "TreeDiagramChart",
    category: "Flow",
    Ctor: TreeDiagramChart,
    summary: "A hierarchy with labelled nodes.",
  },
  {
    key: "calendarheatmap",
    title: "Calendar Heatmap",
    file: "charts/calendar-heatmap-chart.js",
    className: "CalendarHeatmapChart",
    category: "Distribution",
    Ctor: CalendarHeatmapChart,
    summary: "Activity per day across the weeks.",
  },
  {
    key: "spiral",
    title: "Spiral Plot",
    file: "charts/spiral-plot-chart.js",
    className: "SpiralPlotChart",
    category: "Time series",
    Ctor: SpiralPlotChart,
    summary: "A long series wound up to show its cycle.",
  },
  {
    key: "sparkline",
    title: "Sparkline",
    file: "charts/sparkline-chart.js",
    className: "SparklineChart",
    category: "Widgets",
    Ctor: SparklineChart,
    summary: "A trend the size of a word.",
  },
  {
    key: "sparkbar",
    title: "Spark Bar",
    file: "charts/spark-bar-chart.js",
    className: "SparkBarChart",
    category: "Widgets",
    Ctor: SparkBarChart,
    summary: "Small bars for a table or a card.",
  },
  {
    key: "winloss",
    title: "Win / Loss",
    file: "charts/win-loss-chart.js",
    className: "WinLossChart",
    category: "Widgets",
    Ctor: WinLossChart,
    summary: "A row of wins and losses.",
  },
  {
    key: "progressring",
    title: "Progress Ring",
    file: "charts/progress-ring-chart.js",
    className: "ProgressRingChart",
    category: "Widgets",
    Ctor: ProgressRingChart,
    summary: "One percentage as a ring.",
  },
  {
    key: "progressbars",
    title: "Progress Bars",
    file: "charts/progress-bar-list-chart.js",
    className: "ProgressBarListChart",
    category: "Widgets",
    Ctor: ProgressBarListChart,
    summary: "Several percentages in a list.",
  },
  {
    key: "statcard",
    title: "Stat Card",
    file: "charts/trend-stat-card-chart.js",
    className: "TrendStatCardChart",
    category: "Widgets",
    Ctor: TrendStatCardChart,
    summary: "One number with its change and trend.",
  },
  {
    key: "iconchart",
    title: "Icon Chart",
    file: "charts/icon-chart.js",
    className: "IconChart",
    category: "Widgets",
    Ctor: IconChart,
    summary: "A value as the size of an icon.",
  },
  {
    key: "matrixchart",
    title: "Matrix",
    file: "charts/matrix-chart.js",
    className: "MatrixChart",
    category: "Distribution",
    Ctor: MatrixChart,
    summary: "Labelled cells shaded by value.",
  },
  {
    key: "smallmultiples",
    title: "Small Multiples",
    file: "charts/small-multiples-chart.js",
    className: "SmallMultiplesChart",
    category: "Time series",
    Ctor: SmallMultiplesChart,
    summary: "The same chart per region, side by side.",
  },
  {
    key: "wordcloud",
    title: "Word Cloud",
    file: "charts/word-cloud-chart.js",
    className: "WordCloudChart",
    category: "Widgets",
    Ctor: WordCloudChart,
    summary: "Terms sized by weight.",
  },
  {
    key: "tablechart",
    title: "Table Chart",
    file: "charts/table-chart.js",
    className: "TableChart",
    category: "Widgets",
    Ctor: TableChart,
    summary: "Rows with an inline bar.",
  },
  {
    key: "catscatter",
    title: "Categorical Scatter",
    file: "charts/categorical-scatter-chart.js",
    className: "CategoricalScatterChart",
    category: "Distribution",
    Ctor: CategoricalScatterChart,
    summary: "Single values spread across categories.",
  },
  {
    key: "hexbin",
    title: "Hexagonal Binning",
    file: "charts/hexbin-chart.js",
    className: "HexbinChart",
    category: "Distribution",
    Ctor: HexbinChart,
    summary: "Dense points counted in hexagons.",
  },
  {
    key: "contourplot",
    title: "Contour Plot",
    file: "charts/contour-plot-chart.js",
    className: "ContourPlotChart",
    category: "Distribution",
    Ctor: ContourPlotChart,
    summary: "Levels of density over a plane.",
  },
  {
    key: "divergingbar",
    title: "Diverging Bar Chart",
    file: "charts/diverging-bar-chart.js",
    className: "DivergingBarChart",
    category: "Comparison",
    Ctor: DivergingBarChart,
    summary: "Positive and negative values around zero.",
  },
  {
    key: "iconarray",
    title: "Icon Array",
    file: "charts/icon-array-chart.js",
    className: "IconArrayChart",
    category: "Widgets",
    Ctor: IconArrayChart,
    summary: "A share out of a hundred squares.",
  },
  {
    key: "circulartreemap",
    title: "Circular Treemap",
    file: "charts/circular-treemap-chart.js",
    className: "CircularTreemapChart",
    category: "Composition",
    Ctor: CircularTreemapChart,
    summary: "Groups and their items as nested circles.",
  },
  {
    key: "dendrogram",
    title: "Dendrogram",
    file: "charts/dendrogram-chart.js",
    className: "DendrogramChart",
    category: "Flow",
    Ctor: DendrogramChart,
    summary: "The order in which clusters merge.",
  },
  {
    key: "euler",
    title: "Euler Diagram",
    file: "charts/euler-diagram-chart.js",
    className: "EulerDiagramChart",
    category: "Flow",
    Ctor: EulerDiagramChart,
    summary: "Two sets of different size and their overlap.",
  },
  {
    key: "pyramidchart",
    title: "Pyramid Chart",
    file: "charts/pyramid-chart.js",
    className: "PyramidChart",
    category: "Comparison",
    Ctor: PyramidChart,
    summary: "Layers that grow from the top to the base.",
  },
  {
    key: "bumpchart",
    title: "Bump Chart",
    file: "charts/bump-chart.js",
    className: "BumpChart",
    category: "Comparison",
    Ctor: BumpChart,
    summary: "Rank over time, one line per competitor.",
  },
  {
    key: "bumparea",
    title: "Bump Area Chart",
    file: "charts/bump-area-chart.js",
    className: "BumpAreaChart",
    category: "Comparison",
    Ctor: BumpAreaChart,
    summary: "Rank over time as flowing bands.",
  },
  {
    key: "ganttchart",
    title: "Gantt Chart",
    file: "charts/gantt-chart.js",
    className: "GanttChart",
    category: "Comparison",
    Ctor: GanttChart,
    summary: "Tasks by start and duration.",
  },
  {
    key: "barcodechart",
    title: "Barcode Chart",
    file: "charts/barcode-chart.js",
    className: "BarcodeChart",
    category: "Comparison",
    Ctor: BarcodeChart,
    summary: "Every value as one thin line on a scale.",
  },
  {
    key: "ohlcchart",
    title: "OHLC Chart",
    file: "charts/ohlc-chart.js",
    className: "OHLCChart",
    category: "Time series",
    Ctor: OHLCChart,
    summary: "Open and close as ticks on a high-low bar.",
  },
  {
    key: "horizonchart",
    title: "Horizon Chart",
    file: "charts/horizon-chart.js",
    className: "HorizonChart",
    category: "Time series",
    Ctor: HorizonChart,
    summary: "A tall series folded into a thin band.",
  },
  {
    key: "radialhistogram",
    title: "Radial Histogram",
    file: "charts/radial-histogram-chart.js",
    className: "RadialHistogramChart",
    category: "Radial",
    Ctor: RadialHistogramChart,
    summary: "Counts per direction or hour.",
  },
  {
    key: "jitterplot",
    title: "Jitter Plot",
    file: "charts/jitter-plot-chart.js",
    className: "JitterPlotChart",
    category: "Distribution",
    Ctor: JitterPlotChart,
    summary: "Grouped values, spread sideways so none hide.",
  },
  {
    key: "onedheatmap",
    title: "1D Heatmap",
    file: "charts/one-dim-heatmap-chart.js",
    className: "OneDimHeatmapChart",
    category: "Distribution",
    Ctor: OneDimHeatmapChart,
    summary: "One measure as a strip of color.",
  },
  {
    key: "sparkbullet",
    title: "Spark Bullet",
    file: "charts/spark-bullet-chart.js",
    className: "SparkBulletChart",
    category: "Widgets",
    Ctor: SparkBulletChart,
    summary: "One value against a target.",
  },
  {
    key: "sparkdonut",
    title: "Spark Donut",
    file: "charts/spark-donut-chart.js",
    className: "SparkDonutChart",
    category: "Widgets",
    Ctor: SparkDonutChart,
    summary: "One percentage with a caption.",
  },
  {
    key: "sparkcandles",
    title: "Spark Candles",
    file: "charts/spark-candlestick-chart.js",
    className: "SparkCandlestickChart",
    category: "Widgets",
    Ctor: SparkCandlestickChart,
    summary: "A price run in a small space.",
  },
  {
    key: "sparkheatstrip",
    title: "Spark Heat Strip",
    file: "charts/spark-heat-strip-chart.js",
    className: "SparkHeatStripChart",
    category: "Widgets",
    Ctor: SparkHeatStripChart,
    summary: "Recent activity as a strip.",
  },
  {
    key: "sparkrange",
    title: "Spark Range",
    file: "charts/spark-range-chart.js",
    className: "SparkRangeChart",
    category: "Widgets",
    Ctor: SparkRangeChart,
    summary: "A trend inside its own range.",
  },
  {
    key: "sparkcombo",
    title: "Spark Combo",
    file: "charts/spark-combo-chart.js",
    className: "SparkComboChart",
    category: "Widgets",
    Ctor: SparkComboChart,
    summary: "Volume bars with a price line.",
  },
  {
    key: "paretochart",
    title: "Pareto Chart",
    file: "charts/pareto-chart.js",
    className: "ParetoChart",
    category: "Comparison",
    Ctor: ParetoChart,
    summary: "Causes by size with the cumulative share.",
  },
  {
    key: "controlchart",
    title: "Control Chart",
    file: "charts/control-chart.js",
    className: "ControlChart",
    category: "Time series",
    Ctor: ControlChart,
    summary: "A process with its mean and control limits.",
  },
  {
    key: "regressionplot",
    title: "Regression Plot",
    file: "charts/regression-scatter-chart.js",
    className: "RegressionScatterChart",
    category: "Distribution",
    Ctor: RegressionScatterChart,
    summary: "Points with their fitted line.",
  },
  {
    key: "timelinechart",
    title: "Timeline Chart",
    file: "charts/timeline-chart.js",
    className: "TimelineChart",
    category: "Comparison",
    Ctor: TimelineChart,
    summary: "Named events in order.",
  },
  {
    key: "cycleplot",
    title: "Cycle Plot",
    file: "charts/cycle-plot-chart.js",
    className: "CyclePlotChart",
    category: "Time series",
    Ctor: CyclePlotChart,
    summary: "Each month's trend across the years.",
  },
  {
    key: "alluvial",
    title: "Alluvial Diagram",
    file: "charts/alluvial-chart.js",
    className: "AlluvialChart",
    category: "Flow",
    Ctor: AlluvialChart,
    summary: "Flow through several stages.",
  },
  {
    key: "polarstacked",
    title: "Polar Stacked Bar",
    file: "charts/polar-stacked-bar-chart.js",
    className: "PolarStackedBarChart",
    category: "Radial",
    Ctor: PolarStackedBarChart,
    summary: "Stacked values around a cycle.",
  },
  {
    key: "scattermatrix",
    title: "Scatter Matrix",
    file: "charts/scatter-matrix-chart.js",
    className: "ScatterMatrixChart",
    category: "Distribution",
    Ctor: ScatterMatrixChart,
    summary: "Every pair of variables at once.",
  },
  {
    key: "sparklinetable",
    title: "Sparkline Table",
    file: "charts/sparkline-table-chart.js",
    className: "SparklineTableChart",
    category: "Widgets",
    Ctor: SparklineTableChart,
    summary: "A trend and a number per row.",
  },
  {
    key: "kpigrid",
    title: "KPI Grid",
    file: "charts/kpi-grid-chart.js",
    className: "KpiGridChart",
    category: "Widgets",
    Ctor: KpiGridChart,
    summary: "Four numbers with their change.",
  },
  {
    key: "statuslist",
    title: "Status List",
    file: "charts/status-list-chart.js",
    className: "StatusListChart",
    category: "Widgets",
    Ctor: StatusListChart,
    summary: "Services and their state.",
  },
  {
    key: "comparisonbars",
    title: "Comparison Bars",
    file: "charts/comparison-bars-mini-chart.js",
    className: "ComparisonBarsMiniChart",
    category: "Widgets",
    Ctor: ComparisonBarsMiniChart,
    summary: "Now against before, per day.",
  },
  {
    key: "dualaxis",
    title: "Dual-Axis Line",
    file: "charts/dual-axis-line-chart.js",
    className: "DualAxisLineChart",
    category: "Time series",
    Ctor: DualAxisLineChart,
    summary: "Two units over the same months.",
  },
  {
    key: "pctstackedbar",
    title: "100% Stacked Bar",
    file: "charts/percent-stacked-bar-chart.js",
    className: "PercentStackedBarChart",
    category: "Comparison",
    Ctor: PercentStackedBarChart,
    summary: "Parts of a whole, every bar at 100%.",
  },
  {
    key: "pctstackedarea",
    title: "100% Stacked Area",
    file: "charts/percent-stacked-area-chart.js",
    className: "PercentStackedAreaChart",
    category: "Time series",
    Ctor: PercentStackedAreaChart,
    summary: "Shares over time, always 100%.",
  },
  {
    key: "ternaryplot",
    title: "Ternary Plot",
    file: "charts/ternary-plot-chart.js",
    className: "TernaryPlotChart",
    category: "Distribution",
    Ctor: TernaryPlotChart,
    summary: "Mixtures of three parts that sum to one.",
  },
  {
    key: "cohortretention",
    title: "Cohort Retention",
    file: "charts/cohort-retention-chart.js",
    className: "CohortRetentionChart",
    category: "Time series",
    Ctor: CohortRetentionChart,
    summary: "How many of each cohort stay, week by week.",
  },
  {
    key: "cdfplot",
    title: "CDF Plot",
    file: "charts/cdf-chart.js",
    className: "CDFChart",
    category: "Distribution",
    Ctor: CDFChart,
    summary: "The share of values at or below each point.",
  },
  {
    key: "pricevolume",
    title: "Price / Volume",
    file: "charts/price-volume-chart.js",
    className: "PriceVolumeChart",
    category: "Time series",
    Ctor: PriceVolumeChart,
    summary: "Candles with traded volume below.",
  },
  {
    key: "boxstripcombo",
    title: "Box + Strip Combo",
    file: "charts/box-strip-combo-chart.js",
    className: "BoxStripComboChart",
    category: "Distribution",
    Ctor: BoxStripComboChart,
    summary: "Quartiles beside the raw values.",
  },
  {
    key: "histogramnormal",
    title: "Histogram + Normal Fit",
    file: "charts/histogram-normal-chart.js",
    className: "HistogramNormalChart",
    category: "Distribution",
    Ctor: HistogramNormalChart,
    summary: "A histogram against the normal curve.",
  },
  {
    key: "rangearea",
    title: "Range Area Chart",
    file: "charts/range-area-chart.js",
    className: "RangeAreaChart",
    category: "Time series",
    Ctor: RangeAreaChart,
    summary: "An average inside its minimum and maximum.",
  },
  {
    key: "steparea",
    title: "Step Area Chart",
    file: "charts/step-area-chart.js",
    className: "StepAreaChart",
    category: "Time series",
    Ctor: StepAreaChart,
    summary: "A stepped value with the area below.",
  },
  {
    key: "polarline",
    title: "Polar Line Chart",
    file: "charts/polar-line-chart.js",
    className: "PolarLineChart",
    category: "Radial",
    Ctor: PolarLineChart,
    summary: "A daily or yearly cycle that closes.",
  },
  {
    key: "likertchart",
    title: "Likert Scale Chart",
    file: "charts/likert-chart.js",
    className: "LikertChart",
    category: "Comparison",
    Ctor: LikertChart,
    summary: "Survey answers centered on neutral.",
  },
  {
    key: "multiring",
    title: "Multi-Ring Progress",
    file: "charts/multi-ring-progress-chart.js",
    className: "MultiRingProgressChart",
    category: "Widgets",
    Ctor: MultiRingProgressChart,
    summary: "Three percentages in one mark.",
  },
  {
    key: "bubbletimeline",
    title: "Bubble Timeline",
    file: "charts/bubble-timeline-chart.js",
    className: "BubbleTimelineChart",
    category: "Distribution",
    Ctor: BubbleTimelineChart,
    summary: "Events by time and lane, sized by weight.",
  },
  {
    key: "icicle",
    title: "Icicle Chart",
    file: "charts/icicle-chart.js",
    className: "IcicleChart",
    category: "Composition",
    Ctor: IcicleChart,
    summary: "A hierarchy as stacked rows, parent above child.",
  },
  {
    key: "tornado",
    title: "Tornado Chart",
    file: "charts/tornado-chart.js",
    className: "TornadoChart",
    category: "Comparison",
    Ctor: TornadoChart,
    summary: "Which input moves the result most, up and down.",
  },
  {
    key: "hist2d",
    title: "2D Histogram",
    file: "charts/hist2d-chart.js",
    className: "Hist2DChart",
    category: "Distribution",
    Ctor: Hist2DChart,
    summary: "Point counts on a rectangular grid.",
  },
  {
    key: "errorbar",
    title: "Error Bar",
    file: "charts/error-bar-chart.js",
    className: "ErrorBarChart",
    category: "Distribution",
    Ctor: ErrorBarChart,
    aliases: ["error bars", "interval"],
    tags: ["statistical", "uncertainty"],
    summary: "Category value with a low and high whisker.",
  },
  {
    key: "heikinashi",
    title: "Heikin-Ashi",
    file: "charts/heikin-ashi-chart.js",
    className: "HeikinAshiChart",
    category: "Time series",
    Ctor: HeikinAshiChart,
    aliases: ["heikin ashi", "ha candle"],
    tags: ["financial", "candlestick"],
    summary: "Smoothed OHLC candles, not a copy of the raw bars.",
  },
  {
    key: "renko",
    title: "Renko",
    file: "charts/renko-chart.js",
    className: "RenkoChart",
    category: "Time series",
    Ctor: RenkoChart,
    aliases: ["bricks"],
    tags: ["financial"],
    summary: "Fixed-size price bricks. Time is discarded.",
  },
  {
    key: "correlogram",
    title: "Correlogram",
    file: "charts/correlogram-chart.js",
    className: "CorrelogramChart",
    category: "Distribution",
    Ctor: CorrelogramChart,
    aliases: ["correlation matrix", "pearson"],
    tags: ["statistical", "relationship"],
    summary: "Pearson correlation cells. Not a scatter matrix.",
  },
  {
    key: "kagi",
    title: "Kagi",
    file: "charts/kagi-chart.js",
    className: "KagiChart",
    category: "Time series",
    Ctor: KagiChart,
    aliases: ["yin yang", "key chart"],
    tags: ["financial", "reversal"],
    summary:
      "One line that turns after a full reversal. Thick above the last shoulder, thin below the last waist.",
  },
  {
    key: "pointfigure",
    title: "Point and Figure",
    file: "charts/point-figure-chart.js",
    className: "PointFigureChart",
    category: "Time series",
    Ctor: PointFigureChart,
    aliases: ["p&f", "pnf", "x and o"],
    tags: ["financial", "reversal"],
    summary: "Columns of X and O boxes. A column turns after three boxes against it.",
  },
  {
    key: "volumeprofile",
    title: "Volume Profile",
    file: "charts/volume-profile-chart.js",
    className: "VolumeProfileChart",
    category: "Distribution",
    Ctor: VolumeProfileChart,
    aliases: ["volume by price", "market profile"],
    tags: ["financial", "volume", "ohlc"],
    summary: "Traded volume per price level with the point of control and the value area.",
  },
];

/** The categories of `CHART_REGISTRY`, in the order they first appear. */
export const CHART_CATEGORIES: readonly string[] = [
  ...new Set(CHART_REGISTRY.map((entry) => entry.category)),
];
