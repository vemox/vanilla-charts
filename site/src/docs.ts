import guide from "../../docs/guide.md?raw";
import variables from "../../docs/css-variables.md?raw";
import charts from "../../docs/charts.md?raw";
import "./components/app-icon.js";
import { codeBlock, type Lang } from "./lib/code.js";
import { find, h } from "./lib/dom.js";
import { renderMarkdown } from "./lib/markdown.js";
import { fillFacts } from "./lib/facts.js";
import { mountTheme } from "./lib/theme.js";

const DOCS = [
  { id: "guide", name: "Guide", source: guide },
  { id: "charts", name: "Charts and rows", source: charts },
  { id: "css-variables", name: "CSS variables", source: variables },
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
    const body = renderMarkdown(doc.source.replace(/\]\(([\w-]+)\.md\)/g, "](#$1)"));
    for (const pre of body.querySelectorAll("pre")) {
      const lang = /language-(\w+)/.exec(pre.firstElementChild?.className ?? "")?.[1] ?? "";
      const kind: Lang = lang === "css" ? "css" : lang === "bash" || lang === "sh" ? "sh" : "ts";
      pre.replaceWith(codeBlock(pre.textContent ?? "", kind).el);
    }
    for (const table of body.querySelectorAll("table")) {
      const box = h("div", { class: "docs__table", tabindex: "0", role: "region", "aria-label": "Table" });
      table.replaceWith(box);
      box.append(table);
    }
    const headings = [...body.querySelectorAll("h2")];
    for (const el of headings) el.id = `${doc.id}/${slug(el.textContent ?? "")}`;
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
    document.title = `${doc.name} | vanilla-charts`;
  }
  const target = heading ? document.getElementById(`${doc.id}/${heading}`) : null;
  if (target) target.scrollIntoView();
  else scrollTo(0, 0);
}

addEventListener("hashchange", route);
route();
