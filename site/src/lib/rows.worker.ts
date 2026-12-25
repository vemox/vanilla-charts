import { buildIndex } from "@vemox/vanilla-charts";

/** Slow waves, noise, and three one-row spikes at the same relative places. */
function wave(count: number): Float32Array {
  const y = new Float32Array(count);
  let seed = 41;
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0);
  let a = 0;
  let b = 0;
  // The waves are smooth, so one sine for every 64 rows is enough. The noise is new in each row.
  for (let from = 0; from < count; from += 64) {
    const t = from / count;
    const slow = 42 + Math.sin(t * 9) * 11 + Math.sin(t * 31 + 1) * 5 + Math.sin(t * 83) * 2;
    // A slower noise between two random points, 1,024 rows apart.
    if (from % 1024 === 0) [a, b] = [b, next() * 1.4e-9];
    const base = slow + a + ((b - a) * (from % 1024)) / 1024;
    const end = Math.min(count, from + 64);
    for (let i = from; i < end; i++) {
      y[i] = base + next() * 1.63e-9;
    }
  }
  for (const at of [0.19, 0.52, 0.81]) y[Math.floor(count * at)] = 89;
  return y;
}

addEventListener("message", ({ data: count }: MessageEvent<number>) => {
  try {
    const y = wave(count);
    const start = performance.now();
    const index = buildIndex(y);
    const spent = performance.now() - start;
    const parts = index.levels.flatMap(({ min, max, mean }) => [min.buffer, max.buffer, mean.buffer]);
    // Handed over, not copied.
    postMessage({ count, y, index, spent }, { transfer: [y.buffer, ...parts] });
  } catch (error) {
    postMessage({ count, error: String(error) });
  }
});
