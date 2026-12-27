import changelog from "../../CHANGELOG.md?raw";
import type { Release } from "../docs-kit/docs.js";
import { inline, linkGuides } from "./markdown.ts";
import { renderMarkdown } from "./lib/markdown.js";

function changes(group: string): Release["groups"][number] {
  const end = group.indexOf("\n");
  const blocks = [...renderMarkdown(linkGuides(group.slice(end + 1))).children];
  const entries = blocks.flatMap((block) => (block.localName === "ul" ? [...block.children] : [block]));
  return { title: group.slice(0, end).trim(), items: entries.map((entry) => [...entry.childNodes]) };
}

export const releases = (): Release[] =>
  changelog
    .split(/^## /m)
    .slice(1)
    .map((block) => {
      const end = block.indexOf("\n");
      const [, version = "", date] = /^(\S+)(?: \((\d{4}-\d{2}-\d{2})\))?/.exec(block) ?? [];
      const [intro, ...groups] = block.slice(end + 1).split(/^### /m);
      return { version, date, intro: intro.trim() ? inline(linkGuides(intro.trim())) : [], groups: groups.map(changes) };
    });
