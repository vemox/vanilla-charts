import { h } from "./dom.js";

const DAY = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

function until(first: Element | null, stop: string): Element[] {
  const found: Element[] = [];
  for (let el = first; el && !el.matches(stop); el = el.nextElementSibling) found.push(el);
  return found;
}

export function layoutReleases(body: DocumentFragment): void {
  for (const title of body.querySelectorAll("h2")) {
    const [, version, date] = /^(\S+) \((\d{4}-\d{2}-\d{2})\)$/.exec(title.textContent ?? "") ?? [];
    if (!version) continue;
    const id = `changelog/v${version}`;
    const content = until(title.nextElementSibling, "h2");
    const release = h("section", { class: "release", "aria-labelledby": id });
    title.before(release);
    title.id = id;
    title.className = "release__title";
    title.replaceChildren(h("a", { href: `#${id}` }, `v${version}`));
    release.append(
      h(
        "header",
        { class: "release__head" },
        title,
        version === __VERSION__ && h("span", { class: "release__badge" }, "Latest"),
        h("time", { class: "release__date", datetime: date }, DAY.format(new Date(date))),
      ),
    );
    for (const el of content) if (!el.matches("h3")) (release.lastElementChild as Element).after(el);
    for (const kind of content.filter((el) => el.matches("h3"))) {
      const name = kind.textContent ?? "";
      kind.id = `${id}-${name.toLowerCase().replace(/\W+/g, "-")}`;
      const group = h("div", { class: "release__group", "data-breaking": /^Breaking/.test(name) });
      const start = content.indexOf(kind) + 1;
      const next = content.findIndex((el, i) => i >= start && el.matches("h3"));
      group.append(kind, h("div", { class: "release__changes" }, ...content.slice(start, next < 0 ? undefined : next)));
      release.append(group);
    }
  }
}
