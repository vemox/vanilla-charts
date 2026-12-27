import rowsDoc from "../../docs/charts.md?raw";
import variablesDoc from "../../docs/css-variables.md?raw";
import guideDoc from "../../docs/guide.md?raw";
import type { Guide } from "../docs-kit/docs.js";
import { legendGuide } from "./live/legend.ts";
import { speedGuide } from "./live/speed.ts";
import { article, linkGuides } from "./markdown.ts";

function markdownGuide(id: string, title: string, doc: string): Guide {
  const source = linkGuides(doc.replace(/^# .*\n/, "").replace(/\]\(#([\w-]+)\)/g, `](#/guides/${id}/$1)`));
  const [intro, ...parts] = source.split(/^## /m);
  const [first = "", ...rest] = intro.trim().split(/\n\n/);
  const before = rest.join("\n\n").trim();
  return {
    id,
    title,
    lead: first.startsWith("|") ? "" : first.replace(/`|\[([^\]]+)\]\([^)]*\)/g, "$1"),
    sections: () => [
      ...(before ? [{ title: "Before you start", body: article(before, title) }] : []),
      ...parts.map((part) => {
        const end = part.indexOf("\n");
        const name = part.slice(0, end).trim();
        return { title: name, body: article(part.slice(end + 1), name) };
      }),
    ],
  };
}

export const guides: Guide[] = [
  markdownGuide("guide", "Guide", guideDoc),
  markdownGuide("charts", "Charts and their rows", rowsDoc),
  markdownGuide("css-variables", "CSS variables", variablesDoc),
  legendGuide,
  speedGuide,
];
