import { isSafeColor } from "./math.ts";

let raster: CanvasRenderingContext2D | null = null;
const painted = new Map<string, string | null>();

export function rasterColor(value: string): string | null {
  if (typeof CSS === "undefined" || typeof document === "undefined") return null;
  if (/var\(|currentcolor|^(?:inherit|initial|unset|revert)/i.test(value)) return null;
  if (!CSS.supports("color", value)) return null;
  if (!raster) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    raster = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!raster) return null;
  raster.clearRect(0, 0, 1, 1);
  raster.fillStyle = value;
  raster.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = raster.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`;
}

export function colorOf(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 80) return null;
  if (isSafeColor(value)) return value;
  const known = painted.get(value);
  if (known !== undefined) return known;
  const color = rasterColor(value.trim());
  if (painted.size > 512) painted.clear();
  painted.set(value, color);
  return color;
}
