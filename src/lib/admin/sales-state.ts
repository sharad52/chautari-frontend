/** The answer to an admin change on a booking or a visitor. */
export type SalesActionState =
  | { status: 'idle' }
  | { status: 'saved'; message: string; at: number }
  | { status: 'error'; message: string; at: number }
  /** The backend wants the password again; the form retries after the dialog. */
  | { status: 'reauth'; at: number };

export const idleSales: SalesActionState = { status: 'idle' };
