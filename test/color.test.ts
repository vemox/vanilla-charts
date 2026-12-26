import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { overlayTheme } from "../src/css-theme.ts";
import {
  fmtStep,
  isCardToken,
  isSafeColor,
  luminance,
  mixColor,
  parseColor,
  readableOn,
  rgba,
} from "../src/math.ts";
import { DARK_THEME, LIGHT_THEME, PALETTE_LIGHT, PALETTE_RAW, resolveTheme } from "../src/theme.ts";

const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(parseColor(a)), luminance(parseColor(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("color parsing", () => {
  it("fades rgb and hsl colors, not only hex", () => {
    assert.equal(rgba("#e07a3d", 0.5), "rgba(224,122,61,0.5)");
    assert.equal(rgba("rgb(224, 122, 61)", 0.5), "rgba(224,122,61,0.5)");
    assert.equal(rgba("hsl(0, 100%, 50%)", 1), "rgba(255,0,0,1)");
    assert.equal(rgba("hsl(210, 50%, 40%)", 1), "rgba(51,102,153,1)");
  });
  it("keeps the alpha a color already has", () => {
    assert.equal(rgba("rgba(10,20,30,0.5)", 0.5), "rgba(10,20,30,0.25)");
    assert.equal(rgba("transparent", 0.8), "rgba(0,0,0,0)");
    assert.equal(rgba("#0f08", 1), "rgba(0,255,0,0.5333)");
  });
  it("reads the space syntax, percentages, and decimals", () => {
    const same = {
      "rgb(224 122 61)": "rgba(224,122,61,1)",
      "rgb(224 122 61 / 50%)": "rgba(224,122,61,0.5)",
      "rgba(224, 122, 61, 1.0)": "rgba(224,122,61,1)",
      "rgb(100% 0% 0%)": "rgba(255,0,0,1)",
      "hsl(210deg 50% 40% / 0.25)": "rgba(51,102,153,0.25)",
      "hsl(210.0, 50.0%, 40.0%)": "rgba(51,102,153,1)",
    };
    for (const [input, output] of Object.entries(same)) {
      assert.ok(isSafeColor(input), input);
      assert.equal(rgba(input, 1), output);
    }
    for (const input of ["rgb(1 2)", "rgb(1 2 3 4)", "hsl(1 2 3)", "rgb(1,2,3);color:red", "url(x)", "red}"])
      assert.ok(!isSafeColor(input), input);
  });
  it("mixes", () => {
    assert.equal(mixColor("#000000", "#ffffff", 0.5), "rgba(128,128,128,1)");
  });
  it("picks text that reads on the mark, including faint cells", () => {
    for (const theme of [DARK_THEME, LIGHT_THEME]) {
      for (const a of [0.15, 0.4, 0.95]) {
        const f = parseColor("#22d3ee");
        const b = parseColor(theme.bg);
        const mix = (x: number, y: number) => Math.round(x * a + y * (1 - a));
        const over = `rgb(${mix(f.r, b.r)},${mix(f.g, b.g)},${mix(f.b, b.b)})`;
        assert.ok(contrast(readableOn(rgba("#22d3ee", a), theme.bg), over) >= 4.5, `${theme.name} ${a}`);
      }
    }
  });
});

describe("price labels", () => {
  it("keeps two neighboring levels apart", () => {
    assert.deepEqual(
      [108.6, 109.4].map((v) => fmtStep(v, 0.08)),
      ["108.60", "109.40"],
    );
    assert.equal(fmtStep(72, 1), "72");
    assert.equal(fmtStep(72.5, 0.1), "72.5");
    assert.equal(fmtStep(NaN, 1), "–");
  });
});

describe("new variables", () => {
  it("overrides track, highlight, and single heat stops", () => {
    const { theme, tooltip } = overlayTheme(DARK_THEME, {
      "--charts-track-color": "#101010",
      "--charts-highlight-color": "rgba(1, 2, 3, 0.4)",
      "--charts-heat-mid": "#ff0000",
      "--charts-tooltip-title-color": "#abcdef",
    });
    assert.equal(theme.track, "#101010");
    assert.equal(theme.highlight, "rgba(1, 2, 3, 0.4)");
    assert.deepEqual(theme.heat, ["#22548c", "#ff0000", "#fbbf24"]);
    assert.equal(tooltip.title, "#abcdef");
    assert.equal(overlayTheme(DARK_THEME, {}).theme.heat, undefined);
  });
  it("accepts only its own card tokens in a legend", () => {
    assert.equal(isCardToken("var(--cc-good)"), true);
    assert.equal(isCardToken("var(--evil)"), false);
    assert.equal(isCardToken("var(--cc-good, url(x))"), false);
  });
});

describe("gaps and rings", () => {
  it("take the color of the card", () => {
    assert.equal(resolveTheme({ name: "light", bg: "#f3f1ec" }).marker, "#f3f1ec");
    assert.equal(resolveTheme({ bg: "#102030", marker: "#ffffff" }).marker, "#ffffff");
    assert.deepEqual(
      parseColor(resolveTheme({ bg: "transparent" }).marker),
      parseColor(resolveTheme("dark").marker),
    );
    assert.equal(
      overlayTheme(resolveTheme("dark"), { "--charts-background": "#f3f1ec" }).theme.marker,
      "#f3f1ec",
    );
    // Half white over the stock dark card.
    assert.equal(parseColor(resolveTheme({ bg: "rgba(255,255,255,0.5)" }).marker).a, 1);
  });
});

describe("palettes", () => {
  it("reads on their card: 3:1 or more for every series", () => {
    for (const [palette, card] of [
      [PALETTE_RAW, DARK_THEME.bg],
      [PALETTE_LIGHT, LIGHT_THEME.bg],
    ] as const) {
      for (const { a } of palette) assert.ok(contrast(a, card) >= 3, `${a} on ${card}`);
    }
  });
});
