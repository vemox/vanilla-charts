import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const json = <T>(path: string) => JSON.parse(readFileSync(at(path), "utf8")) as T;
const { name, version, repository } = json<{ name: string; version: string; repository: { url: string } }>("../package.json");
const repo = process.env.GITHUB_REPOSITORY
  ? `https://github.com/${process.env.GITHUB_REPOSITORY}`
  : repository.url.replace(/^git\+|\.git$/g, "");

/**
 * Browsers refuse module scripts and CORS stylesheets on file://. A classic
 * deferred script lets someone open dist/index.html with a double click.
 */
const openFromDisk: Plugin = {
  name: "open-from-disk",
  apply: "build",
  enforce: "post",
  transformIndexHtml: {
    order: "post",
    handler: (html) => html.replace(/<script type="module" crossorigin/g, "<script defer").replace(/(<link rel="stylesheet") crossorigin/g, "$1"),
  },
};

// One page per build (see build.mjs): a classic script cannot share chunks.
const page = process.env.PAGE ?? "index.html";

export default defineConfig({
  root: at("."),
  base: "./",
  define: {
    __VERSION__: JSON.stringify(version),
    __PACKAGE__: JSON.stringify(name),
    __JSR__: JSON.stringify(json<{ name: string }>("../jsr.json").name),
    __REPO__: JSON.stringify(repo),
  },
  resolve: { alias: { "@vemox/vanilla-charts": at("../src/index.ts") } },
  plugins: [tailwindcss(), openFromDisk],
  server: { port: 5173 },
  build: {
    outDir: at("dist"),
    emptyOutDir: page === "index.html",
    modulePreload: false,
    cssCodeSplit: false, // otherwise an iife build injects the styles from script
    assetsInlineLimit: 0,
    rollupOptions: { input: at(page), output: { format: "iife" } },
  },
});
