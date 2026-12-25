/**
 * Lowest, highest, and mean value of every 64 rows, four rows at a time. The module is
 * compiled from `scripts/leaves.c`. Where WebAssembly with SIMD is missing, or a content
 * security policy forbids it, `buildIndex` runs the same loop in JavaScript.
 */
const MODULE =
  "AGFzbQEAAAABBwFgA39/fwADAgEABAUBcAEBAQUDAQAQBgcBfwFBgAgLBxMCBm1lbW9yeQIABmxlYXZlcwAACsoDAccDBgJ/A3sCfwR7AX0BfwJAIAFBAUgNACACIAFBA3RqIQNBACEEA0D9DAAAAAAAAAAAAAAAAAAAAAAhBf0MAACA/wAAgP8AAID/AACA/yEG/QwAAIB/AACAfwAAgH8AAIB/IQdBfCEIIAAhCf0MAAAAAAAAAAAAAAAAAAAAACIKIQsDQCAFIAn9AAAAIgz94AH9DAAAgH8AAIB/AACAfwAAgH/9QyIN/a4BIQUgBiAMIAYgDf1S/esBIQYgByAMIAcgDf1S/eoBIQcgCiAMIA39TiIM/V/98AEhCiALIAwgDP0NCAkKCwwNDg8ICQoLDA0OD/1f/fABIQsgCUEQaiEJIAhBBGoiCEE8SQ0AC0MAAMB/IQ4gAiAEQQJ0IghqIg8gB/0fACAH/R8BliAH/R8CliAH/R8DlkMAAMB/IAX9GwAgBf0bAWogBf0bAmogBf0bA2oiCRs4AgAgDyABQQJ0aiAG/R8AIAb9HwGXIAb9HwKXIAb9HwOXQwAAwH8gCRs4AgACQCAJRQ0AIAsgCv3wASIM/SEAIAz9IQGgQQAgCWu3o7YhDgsgAyAIaiAOOAIAIABBgAJqIQAgBEEBaiIEIAFHDQALCws=";

/** Blocks in one call. Their rows and results fit into the 1 MB of the module. */
const BATCH = 3072;
const ROWS = 64;
/** The module keeps nothing at the start of its memory, but 0 is no good address. */
const BASE = 1024;

interface Kernel {
  memory: Float32Array;
  leaves: (rows: number, blocks: number, out: number) => void;
}

let kernel: Kernel | null | undefined;

function load(): Kernel | null {
  try {
    const bytes = Uint8Array.from(atob(MODULE), (c) => c.charCodeAt(0));
    const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes));
    const { memory, leaves } = exports as { memory: WebAssembly.Memory; leaves: Kernel["leaves"] };
    return { memory: new Float32Array(memory.buffer), leaves };
  } catch {
    return null;
  }
}

/** Fill the first `blocks` entries of the three arrays. False when it cannot run here. */
export function fastLeaves(
  values: Float32Array,
  blocks: number,
  min: Float32Array,
  max: Float32Array,
  mean: Float32Array,
): boolean {
  kernel ??= load();
  if (!kernel) return false;
  const { memory, leaves } = kernel;
  const rows = BASE / 4;
  const out = rows + BATCH * ROWS;
  for (let from = 0; from < blocks; from += BATCH) {
    const n = Math.min(BATCH, blocks - from);
    memory.set(values.subarray(from * ROWS, (from + n) * ROWS), rows);
    leaves(rows * 4, n, out * 4);
    min.set(memory.subarray(out, out + n), from);
    max.set(memory.subarray(out + n, out + n * 2), from);
    mean.set(memory.subarray(out + n * 2, out + n * 3), from);
  }
  return true;
}
