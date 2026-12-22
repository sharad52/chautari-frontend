import { isHttpsUrl, isInternalPath } from '@/lib/schemas/common';

/**
 * The site's rich text: a small Markdown subset (paragraphs, `##` and `###`
 * headings, bold, italic, bulleted and numbered lists, links). It is parsed
 * into this tree and rendered as React elements, never as HTML, so anything
 * outside the subset (HTML tags, images, unsafe links) stays plain text.
 */
export type RichInline =
  | { type: 'text'; text: string }
  | { type: 'strong' | 'em'; children: RichInline[] }
  | { type: 'link'; href: string; children: RichInline[] };

export type RichBlock =
  { type: 'p' | 'h2' | 'h3'; inline: RichInline[] } | { type: 'ul' | 'ol'; items: RichInline[][] };

const MAILTO = /^mailto:[^\s@]+@[^\s@]+$/i;
export const isSafeRichLink = (href: string) =>
  isHttpsUrl(href) || isInternalPath(href) || MAILTO.test(href);

// [label](target): the target may hold one pair of brackets, as in javascript:alert(1).
const LINK = /^\[([^\]\n]+)\]\(\s*([^()\s]*(?:\([^()\s]*\))?[^()\s]*)\s*\)/;

function pushText(out: RichInline[], text: string) {
  const last = out.at(-1);
  if (last?.type === 'text') last.text += text;
  else if (text) out.push({ type: 'text', text });
}

function parseInline(s: string): RichInline[] {
  const out: RichInline[] = [];
  let i = 0;
  while (i < s.length) {
    if (s.startsWith('**', i)) {
      const end = s.indexOf('**', i + 2);
      if (end > i + 2) {
        out.push({ type: 'strong', children: parseInline(s.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
      pushText(out, '**');
      i += 2;
      continue;
    }
    const ch = s[i] ?? '';
    if (ch === '*' || ch === '_') {
      const end = s.indexOf(ch, i + 1);
      if (end > i + 1 && s[end + 1] !== ch) {
        out.push({ type: 'em', children: parseInline(s.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    if (ch === '[') {
      const m = LINK.exec(s.slice(i));
      if (m) {
        const [whole, label = '', href = ''] = m;
        const children = parseInline(label);
        if (isSafeRichLink(href)) out.push({ type: 'link', href, children });
        else
          for (const c of children) {
            if (c.type === 'text') pushText(out, c.text);
            else out.push(c);
          }
        i += whole.length;
        continue;
      }
    }
    pushText(out, ch);
    i += 1;
  }
  return out;
}

const BULLET = /^\s{0,3}[-*]\s+(.*)$/;
const NUMBER = /^\s{0,3}\d{1,3}[.)]\s+(.*)$/;
const HEADING = /^\s{0,3}(#{2,3})\s+(.*)$/;

export function parseRichText(text: string): RichBlock[] {
  const blocks: RichBlock[] = [];
  let para: string[] = [];
  let list: { type: 'ul' | 'ol'; items: string[] } | null = null;

  const flush = () => {
    if (para.length) blocks.push({ type: 'p', inline: parseInline(para.join(' ')) });
    if (list) blocks.push({ type: list.type, items: list.items.map(parseInline) });
    para = [];
    list = null;
  };

  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = HEADING.exec(raw);
    if (heading) {
      flush();
      blocks.push({
        type: heading[1] === '##' ? 'h2' : 'h3',
        inline: parseInline((heading[2] ?? '').trim()),
      });
      continue;
    }
    const bullet = BULLET.exec(raw);
    const number = bullet ? null : NUMBER.exec(raw);
    const item = bullet ?? number;
    if (item) {
      const type = bullet ? 'ul' : 'ol';
      if (para.length || (list && list.type !== type)) flush();
      list ??= { type, items: [] };
      list.items.push((item[1] ?? '').trim());
      continue;
    }
    if (list) flush();
    para.push(line);
  }
  flush();
  return blocks;
}

function plainOf(inline: RichInline[]): string {
  return inline.map((n) => (n.type === 'text' ? n.text : plainOf(n.children))).join('');
}

/** The words only, for meta descriptions and search. */
export function richTextToPlain(text: string): string {
  return parseRichText(text)
    .map((b) => ('inline' in b ? plainOf(b.inline) : b.items.map(plainOf).join(' ')))
    .join(' ');
}
