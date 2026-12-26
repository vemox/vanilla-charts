/** Compile src/ to dist/ and check what came out. */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const css = readFileSync(at("src/style.css"), "utf8");

// The stylesheet as a module, for JSR and for pages without a CSS loader.
const styles = `/**
 * The stylesheet of the charts as a string, for JSR and for pages without a CSS loader.
 *
 * Generated from style.css by \`npm run build\`. Edit that file instead.
 *
 * @module
 */

/** The stylesheet that \`@vemox/vanilla-charts/style.css\` holds. */
export const css: string = ${JSON.stringify(css)};

/** Add the stylesheet to the document once. Returns its \`<style>\` element. */
export function injectStyles(target: Document = document): HTMLStyleElement {
  const id = "vanilla-charts-styles";
  const old = target.getElementById(id);
  if (old) return old as HTMLStyleElement;
  const style = target.createElement("style");
  style.id = id;
  style.textContent = css;
  target.head.append(style);
  return style;
}
`;
// Untouched when nothing changed, so a running dev server does not reload for it.
if (!existsSync(at("src/styles.ts")) || readFileSync(at("src/styles.ts"), "utf8") !== styles)
  writeFileSync(at("src/styles.ts"), styles);

rmSync(at("dist"), { recursive: true, force: true });
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
execFileSync(process.execPath, [tsc, "-p", at("tsconfig.json")], { stdio: "inherit" });
copyFileSync(at("src/style.css"), at("dist/style.css"));
// Lets TypeScript accept `import "@vemox/vanilla-charts/style.css"`.
writeFileSync(at("dist/style.css.d.ts"), "export {};\n");

const { CHART_REGISTRY, Engine } = await import("../dist/index.js");
if (typeof Engine.init !== "function") throw new Error("dist/index.js does not export Engine");
for (const { className, file } of CHART_REGISTRY) {
  const mod = await import(`../dist/${file}`);
  if (typeof mod[className] !== "function") throw new Error(`dist/${file} does not export ${className}`);
}
console.log(`dist/ is ready: ${CHART_REGISTRY.length} charts`);
