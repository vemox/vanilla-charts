import { items } from "./items.ts";

const SECTIONS: Record<string, string> = {
  top: "/",
  charts: "/charts/line",
  legend: "/guides/legend",
  theming: "/guides/css-variables",
  speed: "/guides/speed",
  use: "/guides/guide",
};

export function currentAddress(old: string): string {
  if (old in SECTIONS) return SECTIONS[old];
  const key = /^chart-(.+)$/.exec(old)?.[1];
  const item = key && items.find((one) => one.key === key);
  if (item) return `/charts/${item.id}`;
  return old.replace(/^(\/changelog\/[\w-]+?)-\d{4}-\d{2}-\d{2}$/, "$1");
}
