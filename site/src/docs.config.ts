import type { DocsConfig, SearchEntry } from "../docs-kit/shell.js";
import { guides } from "./guides.ts";
import { items, mountThumbnail, type ChartItem } from "./items.ts";

const groups = [...new Set(items.map((item) => item.group))].map((group) => ({
  group,
  items: items.filter((item) => item.group === group).map((item) => ({ label: item.title, href: item.href })),
}));

const guideLinks = guides.map((guide) => ({ label: guide.title, href: `#/guides/${guide.id}` }));

const search: SearchEntry[] = [
  ...items.map((item) => ({ title: item.title, group: item.group, href: item.href, keywords: item.keywords, note: item.summary, item })),
  ...guides.map((guide) => ({ title: guide.title, group: "Guide", href: `#/guides/${guide.id}`, note: guide.lead })),
  {
    title: "Theme studio",
    group: "Tool",
    href: "#/studio",
    note: "Make a light and a dark theme for your charts.",
    keywords: ["colour", "color", "css", "tokens", "style"],
  },
  { title: "Changelog", group: "Page", href: "#/changelog", note: "What changed in every version." },
];

const SUGGESTED = ["Multi-Series Line", "Grouped Bar", "Candlestick", "Heatmap", "Sankey Diagram", "Theme studio"];
const sibling = { label: "Vanilla UI", href: "../vanilla-ui/" };

const config: DocsConfig = {
  product: "Charts",
  mark: "./logo.svg",
  version: __VERSION__,
  repo: __REPO__,
  noun: "chart",
  sibling,
  nav: [
    { id: "items", label: "Charts", href: "#/charts/line" },
    { id: "docs", label: "Docs", href: "#/guides/guide" },
    { id: "studio", label: "Theme studio", href: "#/studio" },
    { id: "changelog", label: "Changelog", href: "#/changelog" },
  ],
  menu: groups.map((entry) => ({ label: entry.group, count: entry.items.length, href: entry.items[0].href })),
  sidebar: [{ group: "Guides", items: guideLinks }, ...groups],
  search,
  suggested: search.filter((entry) => SUGGESTED.includes(entry.title)),
  preview: (entry, host) => (entry.item ? mountThumbnail(entry.item as ChartItem, host) : null),
  footer: [
    {
      title: "Vanilla Charts",
      links: [
        { label: "Charts", href: "#/charts/line" },
        { label: "Theme studio", href: "#/studio" },
        { label: "Changelog", href: "#/changelog" },
      ],
    },
    { title: "Guides", links: guideLinks },
    { title: "Also from vemox", links: [sibling] },
    {
      title: "Source",
      links: [
        { label: "GitHub", href: __REPO__ },
        { label: "npm", href: `https://www.npmjs.com/package/${__PACKAGE__}` },
        { label: "JSR", href: `https://jsr.io/${__JSR__}` },
        { label: "Apache 2.0 licence", href: `${__REPO__}/blob/main/LICENSE` },
      ],
    },
  ],
};

export default config;
