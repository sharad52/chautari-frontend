/** What the rich text toolbar does to the text box, kept pure so it is easy to test. */
export type FormatKind = 'bold' | 'italic' | 'heading' | 'bullets' | 'numbers' | 'link';

export type Edit = { value: string; start: number; end: number };

const SAMPLE: Record<'bold' | 'italic' | 'link', string> = {
  bold: 'bold text',
  italic: 'italic text',
  link: 'link text',
};

function wrap(
  value: string,
  start: number,
  end: number,
  mark: string,
  kind: 'bold' | 'italic',
): Edit {
  const inner = value.slice(start, end) || SAMPLE[kind];
  const next = value.slice(0, start) + mark + inner + mark + value.slice(end);
  return { value: next, start: start + mark.length, end: start + mark.length + inner.length };
}

function eachLine(
  value: string,
  start: number,
  end: number,
  prefix: (i: number, line: string) => string,
): Edit {
  const from = value.lastIndexOf('\n', start - 1) + 1;
  const toNl = value.indexOf('\n', end);
  const to = toNl === -1 ? value.length : toNl;
  const lines = value.slice(from, to).split('\n');
  const changed = lines.map((line, i) => prefix(i, line)).join('\n');
  return {
    value: value.slice(0, from) + changed + value.slice(to),
    start: from,
    end: from + changed.length,
  };
}

const strip = (line: string) => line.replace(/^\s*(#{2,3}\s+|[-*]\s+|\d{1,3}[.)]\s+)/, '');

export function applyFormat(value: string, start: number, end: number, kind: FormatKind): Edit {
  switch (kind) {
    case 'bold':
      return wrap(value, start, end, '**', 'bold');
    case 'italic':
      return wrap(value, start, end, '*', 'italic');
    case 'heading':
      return eachLine(value, start, end, (_, line) => `## ${strip(line)}`);
    case 'bullets':
      return eachLine(value, start, end, (_, line) => `- ${strip(line)}`);
    case 'numbers':
      return eachLine(value, start, end, (i, line) => `${i + 1}. ${strip(line)}`);
    case 'link': {
      const label = value.slice(start, end) || SAMPLE.link;
      const before = `${value.slice(0, start)}[${label}](`;
      const url = 'https://';
      return {
        value: `${before}${url})${value.slice(end)}`,
        start: before.length,
        end: before.length + url.length,
      };
    }
  }
}
