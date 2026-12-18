export type SkipLinkProps = {
  label: string;
  targetId?: string;
};

/** The first focusable element on every page. Hidden until focused. */
export function SkipLink({ label, targetId = 'main' }: SkipLinkProps) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only rounded-control bg-pipal-700 px-4 py-3 font-semibold text-stone-50 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
    >
      {label}
    </a>
  );
}
