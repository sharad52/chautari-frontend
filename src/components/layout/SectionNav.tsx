export type SectionNavProps = {
  label: string;
  /** Four sections: they share one row on phones. */
  sections: ReadonlyArray<{ id: string; label: string }>;
};

/**
 * Links to the sections of a long page. Phones: right under the title, above the facts.
 * Not sticky on very short screens (a phone on its side), where it would hide the text.
 */
export function SectionNav({ label, sections }: SectionNavProps) {
  return (
    <nav
      aria-label={label}
      className="top-16 z-30 max-md:order-first md:mt-6 border-y border-stone-200 bg-stone-50 [@media(min-height:30rem)]:sticky"
    >
      <ul className="mx-auto grid max-w-6xl grid-cols-4 px-2 py-1 sm:flex sm:gap-2 sm:px-3">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              className="flex min-h-11 items-center justify-center rounded-full px-1 text-sm font-semibold text-pipal-700 hover:bg-pipal-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marigold-600 sm:px-4 sm:text-base motion-safe:transition-colors"
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
