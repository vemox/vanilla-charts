import { codeBlock } from "../docs-kit/code.js";
import { h, slug } from "../docs-kit/dom.js";
import { renderMarkdown } from "./lib/markdown.js";

export const inline = (text: string): Node[] => [...(renderMarkdown(text).firstElementChild?.childNodes ?? [])];

export const linkGuides = (source: string): string =>
  source.replace(
    /\]\((?:docs\/)?([\w-]+)\.md(?:#([\w-]+))?\)/g,
    (_, file, heading) => `](#/guides/${file}${heading ? `/${heading}` : ""})`,
  );

export function article(text: string, title: string): Node[] {
  const body = renderMarkdown(text);
  for (const heading of body.querySelectorAll("h3")) heading.id = slug(heading.textContent ?? "");
  [...body.querySelectorAll("pre")].forEach((pre, i) => {
    const language = /language-(\w+)/.exec(pre.firstElementChild?.className ?? "")?.[1] ?? "js";
    pre.replaceWith(codeBlock((pre.textContent ?? "").replace(/\n$/, ""), { language, label: `${title}, example ${i + 1}` }).el);
  });
  [...body.querySelectorAll("table")].forEach((table, i) => {
    const frame = h("div", { class: "dk-scroll", tabindex: "0", role: "region", "aria-label": `${title}, table ${i + 1}` });
    table.replaceWith(frame);
    frame.append(table);
  });
  return [...body.childNodes];
}
