import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build, defineConfig, type Plugin } from "vite";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const json = <T>(path: string) => JSON.parse(readFileSync(at(path), "utf8")) as T;

interface Package {
  name: string;
  version: string;
  repository: { url: string };
  dependencies?: Record<string, string>;
}

const { name, version, repository, dependencies = {} } = json<Package>("../package.json");
const jsr = json<{ name: string }>("../jsr.json");
const repo = process.env.GITHUB_REPOSITORY
  ? `https://github.com/${process.env.GITHUB_REPOSITORY}`
  : repository.url.replace(/^git\+|\.git$/g, "");

const LINE_CHART_PAGE = "\0line-chart-page";

async function lineChartSize(): Promise<string> {
  const result = await build({
    configFile: false,
    root: at("."),
    logLevel: "error",
    plugins: [
      {
        name: "line-chart-page",
        resolveId: (id) => (id === "line-chart-page" ? LINE_CHART_PAGE : null),
        load: (id) =>
          id === LINE_CHART_PAGE
            ? `import { LineChart } from ${JSON.stringify(at("../src/index.ts"))}; globalThis.LineChart = LineChart;`
            : null,
      },
    ],
    build: { write: false, copyPublicDir: false, rollupOptions: { input: "line-chart-page" } },
  });
  const outputs = Array.isArray(result) ? result : "output" in result ? [result] : [];
  const code = outputs
    .flatMap(({ output }) => output)
    .map((file) => (file.type === "chunk" ? file.code : ""))
    .join("");
  return `${(gzipSync(code).length / 1000).toFixed(1)} kB`;
}

const startThemeEarly: Plugin = {
  name: "start-theme-early",
  transformIndexHtml: {
    order: "pre",
    handler: () => [{ tag: "script", children: readFileSync(at("docs-kit/boot.js"), "utf8"), injectTo: "head" }],
  },
};

const shipFontLicences: Plugin = {
  name: "ship-font-licences",
  apply: "build",
  buildStart() {
    for (const file of readdirSync(at("docs-kit/fonts")).filter((one) => one.endsWith(".txt")))
      this.emitFile({ type: "asset", fileName: `assets/${file}`, source: readFileSync(at(`docs-kit/fonts/${file}`)) });
  },
};

const openFromDisk: Plugin = {
  name: "open-from-disk",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (html) =>
      html.replace(/<script type="module" crossorigin/g, "<script defer").replace(/(<link rel="stylesheet") crossorigin/g, "$1"),
  },
};

export default defineConfig(async () => ({
  root: at("."),
  base: "./",
  define: {
    __VERSION__: JSON.stringify(version),
    __PACKAGE__: JSON.stringify(name),
    __JSR__: JSON.stringify(jsr.name),
    __REPO__: JSON.stringify(repo),
    __DEPENDENCIES__: JSON.stringify(Object.keys(dependencies).length),
    __LINE_CHART_SIZE__: JSON.stringify(await lineChartSize()),
  },
  resolve: { alias: { "@vemox/vanilla-charts": at("../src/index.ts") } },
  plugins: [startThemeEarly, shipFontLicences, openFromDisk],
  server: { port: 5173 },
  build: {
    outDir: at("dist"),
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: { format: "iife" as const },
      transform: { define: { "import.meta": "{}" } },
    },
  },
}));
