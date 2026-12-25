import { fileURLToPath } from "node:url";
import { build } from "vite";

const configFile = fileURLToPath(new URL("vite.config.ts", import.meta.url));
for (const page of ["index.html", "docs.html", "studio.html"]) {
  process.env.PAGE = page;
  await build({ configFile, logLevel: "warn" });
}
console.log("site: dist/index.html, dist/docs.html, and dist/studio.html are ready");
