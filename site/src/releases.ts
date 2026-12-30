import type { Release, ReleasePart } from "../docs-kit/docs.js";
import { inline, linkGuides } from "./markdown.ts";
import { renderMarkdown } from "./lib/markdown.js";

function changes(group: string): Release["groups"][number] {
  const end = group.indexOf("\n");
  const blocks = [...renderMarkdown(linkGuides(group.slice(end + 1))).children];
  const entries = blocks.flatMap((block) => (block.localName === "ul" ? [...block.children] : [block]));
  return { title: group.slice(0, end).trim(), items: entries.map((entry) => [...entry.childNodes]) };
}

const FILES = import.meta.glob<string>("../../changelog/*/*.md", { query: "?raw", import: "default", eager: true });
const AREAS = [["components", "Library"], ["docs", "Docs site"]] as const;

function part(id: (typeof AREAS)[number][0], label: string, body: string): ReleasePart {
  const [intro = "", ...groups] = body.split(/^### /m);
  return { id, label, intro: intro.trim() ? inline(linkGuides(intro.trim())) : [], groups: groups.map(changes) };
}

/** One release per version, newest first, with a part for each folder that has notes for it. */
export function releases(): Release[] {
  const found = new Map<string, Release & { parts: ReleasePart[] }>();
  for (const [id, label] of AREAS) {
    for (const [path, text] of Object.entries(FILES)) {
      const [, area, version = ""] = /changelog\/(\w+)\/(\d[\w.-]*)\.md$/.exec(path) ?? [];
      if (area !== id) continue;
      const [, head = "", body = ""] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text) ?? [];
      const release = found.get(version) ?? { version, date: undefined, intro: [], groups: [], parts: [] };
      release.date ??= /^date: *(\S+)/m.exec(head)?.[1];
      release.parts.push(part(id, label, body.replace(/\r\n/g, "\n").trim()));
      found.set(version, release);
    }
  }
  return [...found.values()].sort((a, b) => b.version.localeCompare(a.version, "en", { numeric: true }));
}
