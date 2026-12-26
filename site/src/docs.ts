import guide from "../../docs/guide.md?raw";
import variables from "../../docs/css-variables.md?raw";
import charts from "../../docs/charts.md?raw";
import changelog from "../../CHANGELOG.md?raw";
import "./components/app-icon.js";
import { codeBlock, type Lang } from "./lib/code.js";
import { find, h } from "./lib/dom.js";
import { renderMarkdown } from "./lib/markdown.js";
import { layoutReleases } from "./lib/releases.js";
import { fillFacts } from "./lib/facts.js";
import { mountTheme } from "./lib/theme.js";

const DOCS = [
  { id: "guide", name: "Guide", source: guide },
  { id: "charts", name: "Charts and rows", source: charts },
  { id: "css-variables", name: "CSS variables", source: variables },
  { id: "changelog", name: "Changelog", source: changelog },
];

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

fillFacts();
mountTheme();

const nav = find("[data-docs-nav]");
const article = find("[data-docs-article]");
let shown = "";

/** `#css-variables/examples`: the document, then the heading. The files stay plain Markdown. */
function route(): void {
  const [id, heading] = location.hash.slice(1).split("/");
  const doc = DOCS.find((item) => item.id === id) ?? DOCS[0];
  if (doc.id !== shown) {
    shown = doc.id;
    // Links between the files become links between the documents on this page.
    const source = doc.source
      .replace(/\]\(#([\w-]+)\)/g, `](#${doc.id}/$1)`)
      .replace(/\]\((?:docs\/)?([\w-]+)\.md(?:#([\w-]+))?\)/g, (_, file, at) => `](#${file}${at ? `/${at}` : ""})`);
    const body = renderMarkdown(source);
    for (const pre of body.querySelectorAll("pre")) {
      const lang = /language-(\w+)/.exec(pre.firstElementChild?.className ?? "")?.[1] ?? "";
      const kind: Lang = lang === "css" ? "css" : lang === "bash" || lang === "sh" ? "sh" : "ts";
      pre.replaceWith(codeBlock(pre.textContent ?? "", kind).el);
    }
    let section = doc.name;
    let count = 0;
    for (const el of body.querySelectorAll("h2, h3, table")) {
      if (el.tagName !== "TABLE") {
        section = el.textContent ?? doc.name;
        el.id = `${doc.id}/${slug(section)}`;
        continue;
      }
      const table = el;
      const label = `Table ${++count}: ${section}`;
      const box = h("div", { class: "docs__table", tabindex: "0", role: "region", "aria-label": label });
      table.replaceWith(box);
      box.append(table);
    }
    if (doc.id === "changelog") layoutReleases(body);
    const headings = [...body.querySelectorAll("h2")];
    nav.replaceChildren(
      h(
        "div",
        {},
        ...DOCS.flatMap((item) => [
          h("a", { class: "docs__doc", href: `#${item.id}`, "aria-current": item === doc ? "page" : null }, item.name),
          item === doc && h("div", { class: "docs__toc" }, ...headings.map((el) => h("a", { href: `#${el.id}` }, el.textContent))),
        ]),
      ),
    );
    article.replaceChildren(body);
    for (const link of document.querySelectorAll<HTMLAnchorElement>(".bar__nav a[href*='docs.html']")) {
      const here = link.hash === "#changelog" ? doc.id === "changelog" : doc.id !== "changelog";
      if (here) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    document.title = `${doc.name} | Vanilla Charts`;
  }
  const target = heading ? document.getElementById(`${doc.id}/${heading}`) : null;
  if (target) target.scrollIntoView();
  else scrollTo(0, 0);
}

addEventListener("hashchange", route);
route();
