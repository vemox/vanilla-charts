import { h, icon } from "./dom.js";

export type Lang = "ts" | "css" | "sh" | "json";

const TOKENS: Record<Lang, RegExp> = {
  ts: /(?<note>\/\/[^\n]*)|(?<str>"[^"\n]*"|'[^'\n]*'|`[^`]*`)|(?<key>\b(?:import|from|const|let|new|export|return|for|of|await|async|function|true|false|null)\b)/g,
  css: /(?<note>\/\*[\s\S]*?\*\/)|(?<str>#[0-9a-fA-F]{3,8}\b|"[^"\n]*")|(?<key>--[\w-]+|@[\w-]+)/g,
  sh: /(?<note>#[^\n]*)|(?<str>"[^"\n]*")|(?<key>^(?:npm|cd|unzip)\b)/gm,
  json: /(?<note>\/\/[^\n]*)|(?<str>"[^"\n]*"(?!\s*:))|(?<key>"[^"\n]*"(?=\s*:))/g,
};

function paint(source: string, lang: Lang): DocumentFragment {
  const out = document.createDocumentFragment();
  let last = 0;
  for (const match of source.matchAll(TOKENS[lang])) {
    const groups = match.groups ?? {};
    const kind = groups.note ? "note" : groups.str ? "str" : "key";
    out.append(source.slice(last, match.index), h("span", { class: `tok-${kind}` }, match[0]));
    last = match.index + match[0].length;
  }
  out.append(source.slice(last));
  return out;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // The clipboard API needs a secure context. A page opened from disk has none.
    const area = h("textarea", { class: "sr-only", "aria-hidden": "true" });
    area.value = text;
    const host = document.querySelector("dialog[open]") ?? document.body;
    host.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export interface CodeBlock {
  el: HTMLElement;
  set(source: string, lang?: Lang): void;
}

export function codeBlock(source: string, lang: Lang, label = "Copy the code"): CodeBlock {
  let text = source;
  let kind = lang;
  const code = h("code");
  const glyph = icon("copy");
  const button = h("button", { class: "btn code__copy", "data-shape": "icon", type: "button", "aria-label": label }, glyph);
  let timer = 0;
  button.addEventListener("click", async () => {
    const ok = await copyText(text);
    glyph.setAttribute("name", ok ? "check" : "close");
    button.setAttribute("aria-label", ok ? "Copied" : "Could not copy");
    button.focus();
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      glyph.setAttribute("name", "copy");
      button.setAttribute("aria-label", label);
    }, 1600);
  });
  const el = h("div", { class: "code" }, h("pre", { tabindex: "0" }, code), button);
  const set = (next: string, nextLang: Lang = kind) => {
    text = next;
    kind = nextLang;
    code.replaceChildren(paint(text, kind));
  };
  set(source);
  return { el, set };
}
