/**
 * safe-markdown.js — dependency-free Markdown → DOM renderer.
 *
 * Safety model: output is built with createElement/textContent only. There is no innerHTML path,
 * raw HTML in Markdown is shown as literal text, and every URL passes `safeUrl`.
 * Supported dialect (documented subset): ATX headings, paragraphs, **bold**, *italic*, ~~strike~~,
 * `code`, fenced code, links, images (http/https or same-origin relative paths; never data:/javascript:), blockquotes, nested ul/ol, task lists,
 * hr, GFM tables, backslash escapes. NOT supported: raw HTML, footnotes, setext headings,
 * reference links, autolinks. Extend deliberately and add tests per feature.
 */

export const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:'];

/** Returns the URL if safe, otherwise null. Strips control chars/whitespace browsers ignore inside schemes. */
export function safeUrl(url, { protocols = SAFE_PROTOCOLS, allowRelative = true } = {}) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  const probe = trimmed.replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, '');
  if (!probe) return null;
  if (probe.startsWith('//')) return null;                           // protocol-relative: ambiguous host
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(probe);
  if (scheme) return protocols.includes(scheme[1].toLowerCase() + ':') ? trimmed : null;
  return allowRelative ? trimmed : null;                             // path, ?query, #hash
}

/* ───────────── inline ───────────── */

const INLINE = [
  { re: /\\([\\`*_{}\[\]()#+\-.!|~>])/, make: (m, d) => d.createTextNode(m[1]) },
  { re: /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/, make: (m, d) => { const c = d.createElement('code'); c.textContent = m[2].replace(/^ (.*) $/, '$1'); return c; } },
  { re: /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/, make: (m, d) => {
    const url = safeUrl(m[2], { protocols: ['http:', 'https:'] });
    if (!url) return d.createTextNode(m[1]);
    const img = d.createElement('img'); img.setAttribute('src', url); img.setAttribute('alt', m[1]);
    img.setAttribute('loading', 'lazy'); img.setAttribute('decoding', 'async'); img.setAttribute('referrerpolicy', 'no-referrer');
    return img;
  } },
  { re: /\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/, make: (m, d, render) => {
    const url = safeUrl(m[2]);
    const kids = render(m[1]);
    if (!url) { const s = d.createElement('span'); kids.forEach((k) => s.appendChild(k)); return s; }   // keep text, drop link
    const a = d.createElement('a'); a.setAttribute('href', url); a.setAttribute('rel', 'noopener noreferrer nofollow');
    if (m[3]) a.setAttribute('title', m[3]);
    kids.forEach((k) => a.appendChild(k));
    return a;
  } },
  { re: /(\*\*|__)(?=\S)([\s\S]*?\S)\1/, make: (m, d, render) => { const e = d.createElement('strong'); render(m[2]).forEach((k) => e.appendChild(k)); return e; } },
  { re: /~~(?=\S)([\s\S]*?\S)~~/, make: (m, d, render) => { const e = d.createElement('del'); render(m[1]).forEach((k) => e.appendChild(k)); return e; } },
  { re: /(?<![\w*])\*(?=\S)([\s\S]*?\S)\*(?![\w*])|(?<![\w_])_(?=\S)([\s\S]*?\S)_(?![\w_])/, make: (m, d, render) => { const e = d.createElement('em'); render(m[1] ?? m[2]).forEach((k) => e.appendChild(k)); return e; } },
];

function inline(text, d) {
  const out = [];
  const render = (t) => inline(t, d);
  let rest = text;
  while (rest) {
    let best = null;
    for (const rule of INLINE) {
      const m = rule.re.exec(rest);
      if (m && (!best || m.index < best.m.index)) best = { rule, m };
    }
    if (!best) { out.push(d.createTextNode(rest)); break; }
    if (best.m.index > 0) out.push(d.createTextNode(rest.slice(0, best.m.index)));
    out.push(best.rule.make(best.m, d, render));
    rest = rest.slice(best.m.index + best.m[0].length);
  }
  return out;
}

/* ───────────── blocks ───────────── */

const isHr = (l) => /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/.test(l);
const isFence = (l) => /^ {0,3}(```+|~~~+)\s*([\w+#.-]*)/.exec(l);
const isHeading = (l) => /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l);
const listMark = (l) => /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/.exec(l);
const splitRow = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
const isTableSep = (l) => /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/.test(l) && l.includes('-') && l.includes('|');

function blocks(lines, d, parent, depth = 0) {
  if (depth > 12) { parent.appendChild(d.createTextNode(lines.join('\n'))); return; }   // bounded nesting
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const fence = isFence(line);
    if (fence) {
      const [, marker, lang] = fence; const body = [];
      i++;
      while (i < lines.length && !new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}\\s*$').test(lines[i])) body.push(lines[i++]);
      i++;
      const pre = d.createElement('pre'), code = d.createElement('code');
      if (lang && /^[\w+#.-]+$/.test(lang)) code.className = 'language-' + lang;
      code.textContent = body.join('\n');
      pre.appendChild(code); parent.appendChild(pre);
      continue;
    }
    const h = isHeading(line);
    if (h) { const el = d.createElement('h' + h[1].length); inline(h[2], d).forEach((k) => el.appendChild(k)); parent.appendChild(el); i++; continue; }
    if (isHr(line)) { parent.appendChild(d.createElement('hr')); i++; continue; }

    if (/^ {0,3}>/.test(line)) {
      const q = [];
      while (i < lines.length && /^ {0,3}>/.test(lines[i])) q.push(lines[i++].replace(/^ {0,3}> ?/, ''));
      const bq = d.createElement('blockquote'); blocks(q, d, bq, depth + 1); parent.appendChild(bq);
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = splitRow(line), aligns = splitRow(lines[i + 1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : /^:-/.test(c) ? 'left' : ''));
      i += 2;
      const table = d.createElement('table'), thead = d.createElement('thead'), tbody = d.createElement('tbody');
      const mkRow = (cells, tag, into) => {
        const tr = d.createElement('tr');
        head.forEach((_, c) => { const cell = d.createElement(tag); if (aligns[c]) cell.style.textAlign = aligns[c]; inline(cells[c] ?? '', d).forEach((k) => cell.appendChild(k)); tr.appendChild(cell); });
        into.appendChild(tr);
      };
      mkRow(head, 'th', thead);
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) mkRow(splitRow(lines[i++]), 'td', tbody);
      table.appendChild(thead); table.appendChild(tbody); parent.appendChild(table);
      continue;
    }

    const lm = listMark(line);
    if (lm) {
      const base = lm[1].length, ordered = /\d/.test(lm[2]);
      const list = d.createElement(ordered ? 'ol' : 'ul');
      if (ordered && parseInt(lm[2], 10) !== 1) list.setAttribute('start', String(parseInt(lm[2], 10)));
      while (i < lines.length) {
        const m = listMark(lines[i]);
        if (!m || m[1].length !== base || /\d/.test(m[2]) !== ordered) break;
        const item = d.createElement('li'); let first = m[3];
        const task = /^\[([ xX])\]\s+(.*)$/.exec(first);
        if (task) {
          const cb = d.createElement('input'); cb.type = 'checkbox'; cb.disabled = true; cb.checked = task[1] !== ' ';
          cb.setAttribute('aria-label', task[2]); item.appendChild(cb); item.appendChild(d.createTextNode(' ')); first = task[2];
          item.setAttribute('data-task', '');
        }
        inline(first, d).forEach((k) => item.appendChild(k));
        i++;
        const sub = [];
        while (i < lines.length) {                                 // deeper-indented continuation → nested blocks
          const l = lines[i], lead = /^\s*/.exec(l)[0].length;
          if (!l.trim()) { if (i + 1 < lines.length && /^\s*/.exec(lines[i + 1])[0].length > base) { sub.push(''); i++; continue; } break; }
          if (lead > base) { sub.push(l.slice(Math.min(lead, base + 2))); i++; } else break;
        }
        if (sub.length) blocks(sub, d, item, depth + 1);
        list.appendChild(item);
      }
      parent.appendChild(list);
      continue;
    }

    const para = [];
    while (i < lines.length && lines[i].trim() && !isFence(lines[i]) && !isHeading(lines[i]) && !isHr(lines[i]) && !/^ {0,3}>/.test(lines[i]) && !(para.length && listMark(lines[i]))) para.push(lines[i++].trim());
    const p = d.createElement('p'); inline(para.join(' '), d).forEach((k) => p.appendChild(k)); parent.appendChild(p);
  }
}

/** Render Markdown to a DocumentFragment. Append it with `container.replaceChildren(fragment)`. */
export function renderMarkdown(source, { document: d = globalThis.document, maxLength = 1_000_000 } = {}) {
  const frag = d.createDocumentFragment();
  const src = String(source ?? '').slice(0, maxLength).replace(/\r\n?/g, '\n');
  blocks(src.split('\n'), d, frag);
  return frag;
}
