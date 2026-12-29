import { baseOf, DEFAULTS, valueOf } from "../../docs-kit/studio/model.js";
import { fromOklch, parseRgb, toOklch } from "../../docs-kit/studio/colour.js";
import { BY_NAME } from "./settings.ts";
import { against, audit as auditSeries, generate, HARMONIES, separate } from "./data-colours.ts";
import { PALETTE } from "./palette.ts";
import type { CheckRow, Repair } from "../../docs-kit/plugin.js";
import type { BuiltTheme, ChartPart, Read, Scheme, Scoped, Scope, Share, ThemeState, Values } from "./types.ts";

const SCHEMES: Scheme[] = ["light", "dark"];
const SCOPES: Scope[] = ["all", ...SCHEMES];
const SHARES: Share[] = ["vivid", "spread", "ground"];
const EMPTY: Readonly<ChartPart> = Object.freeze({
  harmony: "wheel",
  vivid: 100,
  spread: 100,
  ground: 100,
  all: Object.freeze({}),
  light: Object.freeze({}),
  dark: Object.freeze({}),
});
const isColour = (name: string) => BY_NAME.get(name)?.kind === "color";
export const RANGES: Record<Share, [number, number, number]> = { vivid: [0, 160, 5], spread: [0, 150, 5], ground: [0, 200, 10] };
export const NAMES = Array.from({ length: 8 }, (_, i) => `series-${i + 1}`);

export const validSetting = (name: string, value: unknown): value is string =>
  BY_NAME.has(name) &&
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.length <= 200 &&
  !/[;{}<>\\@]|\/\*|url\s*\(|image-set|expression|javascript/i.test(value);

export function sanitizePart(input: unknown): ChartPart {
  const given = (input && typeof input === "object" ? input : {}) as Partial<Record<keyof ChartPart, any>>;
  const part: ChartPart = { ...EMPTY, all: {}, light: {}, dark: {} };
  if (HARMONIES.some(({ id }) => id === given.harmony)) part.harmony = given.harmony;
  for (const key of SHARES) {
    const [min, max] = RANGES[key];
    if (typeof given[key] === "number" && Number.isFinite(given[key])) part[key] = Math.min(max, Math.max(min, given[key]));
  }
  for (const scope of SCOPES)
    for (const [name, value] of Object.entries(given[scope] ?? {}))
      if (validSetting(name, value) && isColour(name) === (scope !== "all")) part[scope][name] = value.trim();
  return part;
}

export const partOf = (state: ThemeState): ChartPart => state.parts.charts ?? EMPTY;
export function withPart(state: ThemeState, change: Partial<ChartPart>): ThemeState {
  const next = { ...partOf(state), ...change };
  const plain =
    (["harmony", ...SHARES] as const).every((key) => next[key] === EMPTY[key]) && SCOPES.every((scope) => !Object.keys(next[scope]).length);
  const { charts: _, ...others } = state.parts;
  return { ...state, parts: plain ? others : { ...others, charts: next } };
}
export function withSetting(state: ThemeState, name: string, value: string | null, scheme: Scheme | "all"): ThemeState {
  const scope = isColour(name) ? scheme : "all";
  const values = { ...partOf(state)[scope] };
  if (!value) delete values[name];
  else values[name] = value;
  return withPart(state, { [scope]: values });
}

type Generated = ReturnType<typeof generate>;
const made = new Map<string, Generated>();
function generated(brand: string, brandDark: string | null, part: ChartPart, cards: Record<Scheme, string>): Generated {
  const key = JSON.stringify([brand, brandDark, part.harmony, part.vivid, part.spread, cards]);
  let found = made.get(key);
  if (!found) {
    found = generate({ brand, brandDark, harmony: part.harmony, vivid: part.vivid / 100, spread: part.spread / 100 }, cards);
    if (made.size > 40) made.clear();
    made.set(key, found);
  }
  return found;
}

export function chartValues(state: ThemeState, built: BuiltTheme): Scoped {
  const part = partOf(state);
  const out: Scoped = { all: { ...part.all }, light: {}, dark: {} };
  const base = baseOf(state);
  const changed =
    state.base !== DEFAULTS.base ||
    state.primary !== base.light["--vui-primary"] ||
    state.primaryDark ||
    (["harmony", "vivid", "spread"] as const).some((key) => part[key] !== EMPTY[key]);
  const cards = Object.fromEntries(SCHEMES.map((scheme) => [scheme, valueOf(built, "--vui-surface-elevated", scheme)])) as Record<
    Scheme,
    string
  >;
  if (part.ground !== 100)
    for (const scheme of SCHEMES) {
      const [L, C, H] = toOklch(cards[scheme])!;
      out[scheme].background = fromOklch([
        L,
        Math.min(0.06, (C * part.ground) / 100 + (Math.max(0, part.ground - 100) / 100) * 0.02),
        part.ground > 100 ? toOklch(state.primary)![2] : H,
      ]);
    }
  if (changed) {
    const own = generated(state.primary, state.primaryDark, part, cards);
    for (const scheme of SCHEMES) {
      NAMES.forEach((name, i) => {
        out[scheme][name] = own[scheme].series[i];
      });
      Object.assign(out[scheme], own[scheme].heat);
    }
  }
  for (const scheme of SCHEMES) Object.assign(out[scheme], part[scheme]);
  return out;
}

const plain: Read = (value) => value;
export const seriesOf = (values: Scoped, scheme: Scheme): string[] => NAMES.map((name, i) => values[scheme][name] ?? PALETTE[scheme][i]);
export const cardOf = (values: Scoped, built: BuiltTheme, scheme: Scheme): string =>
  values[scheme].background ?? valueOf(built, "--vui-surface-elevated", scheme);

export function auditPart(state: ThemeState, built: BuiltTheme, read = plain): CheckRow[] {
  const values = chartValues(state, built);
  return SCHEMES.flatMap((scheme) =>
    auditSeries(seriesOf(values, scheme).map(read), read(cardOf(values, built, scheme))).map((row) => ({ ...row, scheme }) as CheckRow),
  );
}

export function repairPart(state: ThemeState, row: Pick<CheckRow, "scheme">, read = plain, built: BuiltTheme): ThemeState {
  const values = chartValues(state, built);
  const card = read(cardOf(values, built, row.scheme));
  const now = seriesOf(values, row.scheme).map(read);
  if (![card, ...now].every(parseRgb)) return state;
  const next = separate(now, card);
  return withPart(state, {
    [row.scheme]: {
      ...partOf(state)[row.scheme],
      ...Object.fromEntries(next.flatMap((colour, i) => (colour === now[i] ? [] : [[NAMES[i], colour]]))),
    },
  });
}

export function repairsOf(before: ThemeState, after: ThemeState, builtBefore: BuiltTheme, builtAfter: BuiltTheme): Repair[] {
  const [old, now] = [chartValues(before, builtBefore), chartValues(after, builtAfter)];
  return SCHEMES.flatMap((scheme) => {
    const card = cardOf(now, builtAfter, scheme);
    const [a, b] = [seriesOf(old, scheme), seriesOf(now, scheme)];
    return a.flatMap((from, i) =>
      from === b[i]
        ? []
        : [{ token: `--charts-${NAMES[i]}`, scheme, from, to: b[i], min: 3, was: against(from, card), now: against(b[i], card) }],
    );
  });
}

export function surprisePart(part: ChartPart | undefined, random: () => number): ChartPart {
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
  const keep = (values?: Values) => Object.fromEntries(Object.entries(values ?? {}).filter(([name]) => !NAMES.includes(name)));
  return {
    ...EMPTY,
    ...part,
    light: keep(part?.light),
    dark: keep(part?.dark),
    all: { ...part?.all },
    harmony: pick(["wheel", "wheel", "analogous", "split", "triad"]),
    vivid: pick([80, 100, 120]),
    spread: pick([80, 100, 130]),
  };
}

export const variables = (state: ThemeState, built: BuiltTheme, scheme: Scheme): Values => {
  const values = chartValues(state, built);
  return Object.fromEntries(Object.entries({ ...values.all, ...values[scheme] }).map(([name, value]) => [`--charts-${name}`, value]));
};
