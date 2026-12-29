import { parseRgb } from "../../docs-kit/studio/colour.js";

const CANVAS = [
  "--charts-series-1",
  "--charts-series-2",
  "--charts-series-3",
  "--charts-series-4",
  "--charts-series-5",
  "--charts-series-6",
  "--charts-series-7",
  "--charts-series-8",
  "--charts-good",
  "--charts-bad",
  "--charts-foreground",
  "--charts-muted-color",
  "--charts-background",
  "--charts-primary",
];
interface Found {
  name: string;
  uses: string;
  through: null;
}

export function drawn(canvas: HTMLCanvasElement): Found[] {
  if (!canvas.width) return [];
  const context = new OffscreenCanvas(canvas.width, canvas.height).getContext("2d", { willReadFrequently: true });
  if (!context) return [];
  context.drawImage(canvas, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const style = getComputedStyle(canvas);
  const wanted = CANVAS.map((name) => ({
    name,
    rgb: parseRgb(style.getPropertyValue(name).trim())?.map((v: number) => Math.round(v * 255)) as number[] | undefined,
    hits: 0,
  })).filter((one): one is typeof one & { rgb: number[] } => Boolean(one.rgb));
  const byKey = new Map<string, (typeof wanted)[number]>();
  for (const one of wanted) {
    const key = one.rgb.join();
    byKey.set(key, byKey.get(key) ?? one);
  }
  const keys = [...byKey.values()];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 250) continue;
    for (const one of keys)
      if (Math.abs(data[i] - one.rgb[0]) + Math.abs(data[i + 1] - one.rgb[1]) + Math.abs(data[i + 2] - one.rgb[2]) <= 3) {
        one.hits += 1;
        break;
      }
  }
  const series = new Map(Array.from({ length: 8 }, (_, i) => [`--charts-series-${i + 1}`, `series ${i + 1}`]));
  const uses: Record<string, string> = {
    "--charts-good": "gain",
    "--charts-bad": "loss",
    "--charts-foreground": "numbers",
    "--charts-muted-color": "labels",
    "--charts-background": "card",
    "--charts-primary": "accent",
  };
  return keys
    .filter((one) => one.hits > 6)
    .sort((a, b) => b.hits - a.hits)
    .map((one) => ({ name: one.name, uses: `${series.get(one.name) ?? uses[one.name]}, found in the drawing`, through: null }));
}
