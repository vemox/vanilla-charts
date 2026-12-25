import { buildIndex, mergeIndexes, type SeriesIndex } from "@vemox/vanilla-charts";
import { wave } from "./wave.js";

/** Rows `from` up to `to` of a series with `count` rows. */
export interface Piece {
  job: number;
  count: number;
  from: number;
  to: number;
}

export interface Indexed {
  job: number;
  from: number;
  index?: SeriesIndex;
  error?: string;
}

/** Rows in memory at a time. A multiple of 1,024. */
const CHUNK = 1 << 18;
let chunk: Float32Array | undefined;

addEventListener("message", ({ data: { job, count, from, to } }: MessageEvent<Piece>) => {
  try {
    chunk ??= new Float32Array(CHUNK);
    const parts: SeriesIndex[] = [];
    // Make some rows, index them, and overwrite them with the next ones.
    for (let at = from; at < to; at += CHUNK)
      parts.push(buildIndex(wave(chunk.subarray(0, Math.min(CHUNK, to - at)), at, count)));
    const index = mergeIndexes(parts);
    const transfer = index.levels.flatMap(({ min, max, mean }) => [min.buffer, max.buffer, mean.buffer]);
    postMessage({ job, from, index } satisfies Indexed, { transfer });
  } catch (error) {
    postMessage({ job, from, error: String(error) } satisfies Indexed);
  }
});
