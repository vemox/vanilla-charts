/** What the two registries get. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CHART_REGISTRY } from "../src/index.ts";
import { css } from "../src/styles.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const pkg = JSON.parse(read("package.json"));
const jsr = JSON.parse(read("jsr.json"));

test("npm and JSR agree on name and version", () => {
  assert.equal(jsr.name, pkg.name);
  assert.equal(jsr.version, pkg.version);
});

test("every export has a doc comment, and every extra entry point a module doc", () => {
  const seen = new Set();
  const walk = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const text = read(path);
    for (const [, from] of text.matchAll(/^(?:export|\} from|import)[^;"]*"(\.[^"]+\.ts)";$/gm))
      walk(new URL(from, `file:///${path}`).pathname.slice(1));
  };
  const entries = Object.values(jsr.exports).map((path) => path.replace("./", ""));
  entries.forEach(walk);
  assert.ok(seen.size > 128);

  const main = [...seen].filter((path) => /^src\/(?:index|core)\.ts$/.test(path));
  const names = new Set();
  for (const path of main)
    for (const [, list] of read(path).matchAll(/export (?:type )?\{([^}]+)\}/g))
      for (const name of list.split(",")) if (name.trim()) names.add(name.trim().replace(/^type /, ""));
  assert.ok(names.size > 250);

  const bare = [];
  for (const path of seen)
    for (const { 1: name, index } of read(path).matchAll(
      /^export (?:abstract |async )*(?:class|function|interface|type|const) (\w+)/gm,
    ))
      if ((names.has(name) || entries.includes(path)) && !read(path).slice(0, index).endsWith("*/\n"))
        bare.push(`${path}: ${name}`);
  assert.deepEqual(bare, []);
  for (const path of entries.slice(1)) assert.match(read(path), /^\/\*\*(?:(?!\*\/)[^])*@module/, path);
});

test("the changelog and the README belong to this version", () => {
  const releases = [...read("CHANGELOG.md").matchAll(/^## (.+)$/gm)].map(([, heading]) => {
    const parts = /^(\d+)\.(\d+)\.(\d+) \((\d{4}-\d{2}-\d{2})\)$/.exec(heading);
    assert.ok(parts, `"## ${heading}" is not "## 1.2.3 (2026-12-31)"`);
    return { version: heading.split(" ")[0], order: parts.slice(1, 4).map(Number), date: parts[4] };
  });
  assert.equal(releases[0].version, pkg.version, "CHANGELOG.md starts with another version");
  releases.slice(1).forEach(({ order, date, version }, i) => {
    const newer = releases[i];
    const step = newer.order.map((part, k) => part - order[k]).find((part) => part !== 0) ?? 0;
    assert.ok(step > 0 && newer.date >= date, `${newer.version} does not follow ${version}`);
  });
  for (const [, version] of read("README.md").matchAll(/vanilla-charts@([\d.]+\d)/g))
    assert.equal(version, pkg.version, "README.md names another version");
});

test("the package has no runtime dependencies", () => {
  for (const field of ["dependencies", "peerDependencies", "optionalDependencies"])
    assert.equal(pkg[field], undefined);
});

test("styles.ts holds the same CSS as style.css", () => {
  assert.equal(css, read("src/style.css"), "run npm run build");
});

test("every chart file is exported and registered once", () => {
  const files = readdirSync(new URL("../src/charts", import.meta.url)).map(
    (name) => `charts/${name.replace(/\.ts$/, ".js")}`,
  );
  assert.deepEqual(CHART_REGISTRY.map((entry) => entry.file).sort(), files.sort());
  assert.equal(new Set(CHART_REGISTRY.map((entry) => entry.key)).size, files.length);
});

test("docs/charts.md lists every chart", () => {
  const doc = read("docs/charts.md");
  for (const { className } of CHART_REGISTRY)
    assert.ok(doc.includes(`\`${className}\``), `${className}: run npm run docs`);
});

test("a chart and its registry entry have the same name", async () => {
  const { FakeElement } = await import("./dom.mjs");
  for (const { Ctor, key, title } of CHART_REGISTRY) {
    const chart = new Ctor(new FakeElement("div"));
    assert.deepEqual([chart.key, chart.title], [key, title]);
    chart.destroy();
  }
});

test("a release tag may start with v, and must match the version", () => {
  const root = new URL("..", import.meta.url);
  const prepare = (tag) => {
    const dir = mkdtempSync(join(tmpdir(), "vanilla-charts-"));
    try {
      for (const path of ["scripts", "package.json", "jsr.json"])
        cpSync(new URL(path, root), join(dir, path), { recursive: true });
      // Not the real one: the release workflow has rewritten it before the tests run.
      writeFileSync(join(dir, "README.md"), '<img src="docs/a.webp">');
      const env = { ...process.env, GITHUB_REF_NAME: tag, GITHUB_REPOSITORY: "vemox/vanilla-charts" };
      delete env.GITHUB_OUTPUT;
      execFileSync(process.execPath, [join(dir, "scripts/prepare-release.mjs")], { env, stdio: "pipe" });
      return readFileSync(join(dir, "README.md"), "utf8");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  for (const tag of [pkg.version, `v${pkg.version}`])
    assert.ok(
      prepare(tag).includes(`raw.githubusercontent.com/vemox/vanilla-charts/${tag}/docs/a.webp`),
      tag,
    );
  assert.throws(() => prepare("v99.0.0"), /The tag is v99\.0\.0/);
});
