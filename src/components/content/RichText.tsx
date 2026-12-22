import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { parseRichText, type RichInline } from '@/lib/rich-text';

const linkStyles =
  'font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 rounded-sm';

function renderInline(nodes: RichInline[]): ReactNode {
  return nodes.map((n, i) => {
    switch (n.type) {
      case 'text':
        return <Fragment key={i}>{n.text}</Fragment>;
      case 'strong':
        return <strong key={i}>{renderInline(n.children)}</strong>;
      case 'em':
        return <em key={i}>{renderInline(n.children)}</em>;
      case 'link':
        return n.href.startsWith('/') ? (
          <Link key={i} href={n.href} className={linkStyles}>
            {renderInline(n.children)}
          </Link>
        ) : (
          <a key={i} href={n.href} rel="noopener noreferrer" className={linkStyles}>
            {renderInline(n.children)}
          </a>
        );
    }
  });
}

/**
 * Shows rich text from the API. The text is parsed into an allowlisted tree
 * (src/lib/rich-text.ts) and rendered as elements: no HTML from the text ever
 * reaches the page, and unsafe links stay plain words.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = parseRichText(text);
  if (blocks.length === 0) return null;
  return (
    <div
      className={cn(
        'flex max-w-prose flex-col gap-4 text-lg leading-relaxed text-stone-900',
        className,
      )}
    >
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'h2':
            return (
              <h3 key={i} className="mt-2 font-display text-2xl font-semibold">
                {renderInline(b.inline)}
              </h3>
            );
          case 'h3':
            return (
              <h4 key={i} className="mt-1 text-xl font-semibold">
                {renderInline(b.inline)}
              </h4>
            );
          case 'p':
            return <p key={i}>{renderInline(b.inline)}</p>;
          case 'ul':
          case 'ol': {
            const List = b.type;
            return (
              <List
                key={i}
                className={cn(
                  'flex flex-col gap-1 pl-6',
                  b.type === 'ul' ? 'list-disc' : 'list-decimal',
                )}
              >
                {b.items.map((item, j) => (
                  <li key={j}>{renderInline(item)}</li>
                ))}
              </List>
            );
          }
        }
      })}
    </div>
  );
}
