/**
 * Shared surface imported by every chart module.
 * Re-exports keep chart files on one import path.
 */
export { PALETTE, PAD, FONT, ChartBase, dateLabel, timeOf } from "./chart-base.ts";
export { Engine } from "./engine.ts";
export { Tooltip } from "./tooltip.ts";
export {
  decimateMinMax,
  decimateLttb,
  decimateUnion,
  distToSegment,
  REACH,
  slotAt,
  pointAt,
  stepAt,
  buildScreenGrid,
  nearestInGrid,
  bin2d,
  retainRows,
} from "./lod.ts";
export {
  clamp,
  rgba,
  mixColor,
  readableOn,
  parseColor,
  hexToRgb,
  niceMax,
  fmtNum,
  fmtStep,
  fmtValue,
  maxOf,
  minOf,
  sumOf,
  safeDiv,
  nearestIndexByRatio,
  indexBySlot,
  genOhlcBar,
  finite,
  meanOf,
  stdevOf,
  largestRemainder,
  isSafeColor,
} from "./math.ts";
export {
  roundRect,
  drawSmoothPath,
  fillSmoothBand,
  crisp,
  snap,
  hair,
  NONE,
  fillBox,
  binEdges,
  candleBox,
  barCorners,
  thin,
  popAt,
  measureText,
  clipRect,
  layoutArcs,
  arcGap,
  angleInSpan,
  fitRadius,
  cornerRadii,
  ringStack,
  fitRingWidth,
  cellBox,
  pointInCell,
  bandLayout,
  groupedBarLayout,
  fillWedge,
  strokeRing,
  fillStackedColumn,
  fillStackedRow,
  cullAxisLabels,
} from "./draw.ts";
export { overlayTheme, CHART_STYLE_VARS, readStyleMap } from "./css-theme.ts";
export {
  heikinAshi,
  renkoBricks,
  pearson,
  numericColumns,
  kagiLines,
  pointAndFigure,
  volumeProfile,
  priceOf,
  niceStep,
  finiteRange,
} from "./series.ts";
export type {
  RenkoBrick,
  KagiLine,
  KagiPiece,
  FigureColumn,
  PriceRow,
  VolumeBin,
  VolumeProfile,
  VolumeRow,
} from "./series.ts";
export { DARK_THEME, LIGHT_THEME, resolveTheme } from "./theme.ts";
export type {
  ChartDatum,
  ChartOptions,
  ChartPhase,
  Padding,
  Point,
  Theme,
  ThemeName,
  TooltipRow,
  LegendItem,
  RegistryEntry,
  GraphNode,
  GraphEdge,
  OhlcBar,
  AppendOptions,
  AppendResult,
  AppendMode,
  HitResult,
  OverflowPolicy,
} from "./types.ts";
export { niceScale, fixedScale } from "./scale.ts";
export type { Scale } from "./scale.ts";
export { binValues, densityOf, quantile, quartiles } from "./stats.ts";
export type { Bin, Density, Quartiles } from "./stats.ts";
export { buildTree, walkTree } from "./tree.ts";
export type { TreeNode, TreeRow } from "./tree.ts";
export type { Entrance, Shaped } from "./chart-base.ts";
export type { AnimationOptions, Easing } from "./motion.ts";
export type { TooltipContent, ChartValue } from "./types.ts";
export type { SharedTooltip, TooltipStyle } from "./tooltip.ts";
export { buildIndex, mergeIndexes } from "./arrays.ts";
export type { IndexLevel, NumberArray, RowReader, SeriesArrays, SeriesIndex } from "./arrays.ts";
export type { Source } from "./envelope.ts";
export type { SelectMode, SeriesInteractionOptions, SeriesSelection } from "./selection.ts";
export type { ZoomOptions, ZoomView } from "./zoom.ts";
export { columns, ColumnPen, fillArea, type Join, strokeLine } from "./pixels.ts";
