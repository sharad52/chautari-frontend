/**
 * What an admin content form gets back from its save action, and what the
 * publish panel gets back from status changes. Success redirects instead.
 * Every failure carries the values the owner typed, so nothing is lost.
 */
export type ContentFormState<V> =
  | { status: 'idle' }
  | { status: 'invalid'; values: V; fieldErrors: Record<string, string> }
  | {
      status: 'conflict';
      values: V;
      theirs: V;
      theirsVersion: number;
      /** Keys of V the other person changed. */
      changed: string[];
    }
  | { status: 'error'; values: V; message: string };

/** For publish, unpublish, archive and delete. */
export type ContentStatusState =
  | { status: 'idle' }
  | { status: 'error'; message: string; at: number }
  | { status: 'reauth'; at: number };

export type SaveAction<V> = (
  prev: ContentFormState<V>,
  form: FormData,
) => Promise<ContentFormState<V>>;
export type StatusChangeAction = (
  prev: ContentStatusState,
  form: FormData,
) => Promise<ContentStatusState>;

/** Keys whose values differ between two sets of form values. */
export function changedKeys<V extends object>(a: V, b: V): string[] {
  return (Object.keys(a) as Array<keyof V>)
    .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
    .map(String);
}

/** Errors sorted by the order of their fields on screen, so a summary reads top to bottom. */
export function inScreenOrder(
  errors: Record<string, string>,
  order: readonly string[],
): Record<string, string> {
  // The most specific entry wins, so "days" can rank the list and "days.0.title" a field in it.
  const rank = (path: string) => {
    let best = order.length;
    let bestLength = -1;
    order.forEach((f, i) => {
      if ((path === f || path.startsWith(`${f}.`)) && f.length > bestLength) {
        best = i;
        bestLength = f.length;
      }
    });
    return best;
  };
  return Object.fromEntries(
    Object.entries(errors).sort(
      ([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'en', { numeric: true }),
    ),
  );
}
