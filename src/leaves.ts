/**
 * Lowest, highest, and mean value of every 64 rows, four rows at a time. The module is
 * compiled from `scripts/leaves.c`. Where WebAssembly with SIMD is missing, or a content
 * security policy forbids it, `buildIndex` runs the same loop in JavaScript.
 */
const MODULE =
  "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";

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
