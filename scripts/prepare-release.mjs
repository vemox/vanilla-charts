/**
 * Runs in the release workflow, after checkout of a tag. Nothing is committed.
 * Without GitHub's variables it uses the version and repository in package.json,
 * which is what the first publish from your own computer needs.
 * 1. The tag, package.json, and jsr.json must name the same version.
 * 2. package.json gets the address of the repository that publishes it. npm
 *    compares the two before it accepts a trusted publisher.
 * 3. README links become absolute, because npm and JSR show the file elsewhere.
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const json = (path) => JSON.parse(readFileSync(at(path), "utf8"));
const pkg = json("package.json");
const tag = process.env.GITHUB_REF_NAME ?? pkg.version;
// `v0.1.0` releases 0.1.0. Links below keep the tag as it was pushed.
const release = tag.replace(/^v/, "");
const repo = process.env.GITHUB_REPOSITORY ?? /github\.com\/(.+)\.git$/.exec(pkg.repository.url)[1];

for (const [file, version] of [
  ["package.json", pkg.version],
  ["jsr.json", json("jsr.json").version],
]) {
  if (version !== release) throw new Error(`The tag is ${tag}, but ${file} says ${version}`);
}

const [owner, name] = repo.split("/");
pkg.repository = { type: "git", url: `git+https://github.com/${repo}.git` };
pkg.bugs = `https://github.com/${repo}/issues`;
pkg.homepage = `https://${owner.toLowerCase()}.github.io/${name}/`;
writeFileSync(at("package.json"), JSON.stringify(pkg, null, 2) + "\n");

const readme = readFileSync(at("README.md"), "utf8")
  .replace(/(src|srcset)="docs\//g, `$1="https://raw.githubusercontent.com/${repo}/${tag}/docs/`)
  .replace(/\]\(((?:docs|LICENSE|\.github)[^)]*)\)/g, `](https://github.com/${repo}/blob/${tag}/$1)`)
  .replaceAll("vemox.github.io/vanilla-charts", `${owner.toLowerCase()}.github.io/${name}`)
  .replaceAll("status/vemox/vanilla-charts", `status/${repo}`)
  .replaceAll("github.com/vemox/vanilla-charts", `github.com/${repo}`);
writeFileSync(at("README.md"), readme);

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `name=${pkg.name}\nversion=${release}\nchannel=${release.includes("-") ? "next" : "latest"}\n`,
  );
}
console.log(`${pkg.name} ${release} from ${repo}`);
