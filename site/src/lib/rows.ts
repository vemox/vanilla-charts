import { mergeIndexes, type SeriesIndex } from "@vemox/vanilla-charts";
import Worker from "./rows.worker.ts?worker&inline";
import type { Indexed, Piece } from "./rows.worker.ts";

/** Rows in one message to a worker. A multiple of the chunk in the worker. */
const PIECE = 1 << 22;

export interface Rows {
  count: number;
  index: SeriesIndex;
  /** Milliseconds from the order to the finished index. */
  spent: number;
}

/** Workers that make and index rows, as many as the machine has cores to spare. */
export class RowMakers {
  private workers: Worker[] = [];
  private job = 0;

  stop(): void {
    this.job++;
    for (const worker of this.workers) worker.terminate();
    this.workers = [];
  }

  /** Null when a newer call has taken over. */
  make(count: number): Promise<Rows | null> {
    const job = ++this.job;
    const start = performance.now();
    const pieces: Piece[] = [];
    for (let from = 0; from < count; from += PIECE) pieces.push({ job, count, from, to: Math.min(count, from + PIECE) });
    const total = pieces.length;
    const done: Indexed[] = [];
    const cores = Math.min(8, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));
    while (this.workers.length < Math.min(cores, total)) this.workers.push(new Worker());
    return new Promise((resolve, reject) => {
      const next = (worker: Worker) => {
        const piece = pieces.shift();
        if (piece) worker.postMessage(piece);
      };
      for (const worker of this.workers) {
        worker.onmessage = ({ data }: MessageEvent<Indexed>) => {
          if (job !== this.job) return resolve(null);
          // The answer to an older order. This worker is free now.
          if (data.job !== job) return next(worker);
          if (data.error || !data.index) return reject(new Error(data.error));
          done.push(data);
          if (done.length < total) return next(worker);
          done.sort((a, b) => a.from - b.from);
          const index = mergeIndexes(done.map((part) => part.index as SeriesIndex));
          resolve({ count, index, spent: performance.now() - start });
        };
        worker.onerror = (event) => reject(new Error(event.message || "The worker did not start"));
        next(worker);
      }
    });
  }
}
