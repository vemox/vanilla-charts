const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const STEPS = [
  1,
  2,
  5,
  10,
  20,
  50,
  100,
  200,
  500,
  SECOND,
  2 * SECOND,
  5 * SECOND,
  15 * SECOND,
  30 * SECOND,
  MINUTE,
  2 * MINUTE,
  5 * MINUTE,
  15 * MINUTE,
  30 * MINUTE,
  HOUR,
  3 * HOUR,
  6 * HOUR,
  12 * HOUR,
  DAY,
  2 * DAY,
  7 * DAY,
];

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
const YEAR = format({ year: "numeric" });
const MONTH = format({ month: "short", year: "numeric" });
const DATE = format({ month: "short", day: "numeric" });
const CLOCK = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const FINE = format({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

/** A point in time, as exact as `step` asks for. UTC, like every date in a chart. */
export function timeText(time: number, step: number): string {
  if (!Number.isFinite(time) || Math.abs(time) > 8.64e15) return "–";
  if (step >= 360 * DAY) return YEAR.format(time);
  if (step >= 28 * DAY) return MONTH.format(time);
  if (step >= DAY || time % DAY === 0) return DATE.format(time);
  if (step >= MINUTE) return CLOCK.format(time);
  const ms = step < SECOND ? "." + String((((time % SECOND) + SECOND) % SECOND) | 0).padStart(3, "0") : "";
  return FINE.format(time) + ms;
}

/** A point in time in full, for a tooltip. */
export function momentText(time: number, step: number): string {
  if (!Number.isFinite(time) || Math.abs(time) > 8.64e15) return "–";
  const date = `${DATE.format(time)}, ${YEAR.format(time)}`;
  return step >= DAY && time % DAY === 0 ? date : `${date}, ${timeText(time + 1e-6, Math.min(step, HOUR))}`;
}

/** Round times between `lo` and `hi`, about `target` of them. */
export function timeTicks(lo: number, hi: number, target: number): { at: number; text: string }[] {
  const want = (hi - lo) / Math.max(1, target);
  const out: { at: number; text: string }[] = [];
  if (!(want > 0) || !Number.isFinite(want)) return out;
  const step = STEPS.find((size) => size >= want);
  if (step) {
    // Weeks start on a Monday. Day 4 of the epoch was one.
    const zero = step === 7 * DAY ? 4 * DAY : 0;
    for (let at = Math.ceil((lo - zero) / step) * step + zero; at <= hi; at += step)
      out.push({ at, text: timeText(at, step) });
    return out;
  }
  const months = [1, 2, 3, 6].find((count) => count * 30.4 * DAY >= want);
  const date = new Date(lo);
  if (months) {
    for (let i = 0; i < 400; i++) {
      const at = Date.UTC(
        date.getUTCFullYear(),
        Math.ceil(date.getUTCMonth() / months) * months + i * months,
        1,
      );
      if (at > hi) break;
      if (at >= lo) out.push({ at, text: timeText(at, 30 * DAY) });
    }
    return out;
  }
  const size = 10 ** Math.floor(Math.log10(want / (365.25 * DAY)));
  const years = Math.max(1, [1, 2, 5, 10].map((n) => n * size).find((n) => n * 365.25 * DAY >= want) ?? 1);
  for (let y = Math.ceil(date.getUTCFullYear() / years) * years; ; y += years) {
    const at = Date.UTC(y, 0, 1);
    if (!(at <= hi)) break;
    if (at >= lo) out.push({ at, text: timeText(at, 365 * DAY) });
  }
  return out;
}
