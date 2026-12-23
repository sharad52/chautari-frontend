/** The answer to a My security action. Codes and keys live only in this one answer. */
export type SecurityActionState =
  | { status: 'idle' }
  | { status: 'saved'; message: string; at: number }
  | {
      status: 'error';
      message: string;
      /** Form fields to mark as wrong, with their messages. */
      fields?: Partial<
        Record<'currentPassword' | 'newPassword' | 'confirmPassword' | 'code', string>
      >;
      at: number;
    }
  /** The backend wants proof again; `code` means only an authenticator code will do. */
  | { status: 'reauth'; method: 'any' | 'code'; at: number }
  /** New recovery codes, shown once. */
  | { status: 'codes'; codes: string[]; at: number }
  /** A move to a new authenticator app: the QR drawing and the key to type by hand. */
  | { status: 'rotation'; qr: { size: number; d: string }; secret: string; at: number };

export const idleSecurity: SecurityActionState = { status: 'idle' };
