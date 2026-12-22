/**
 * What the visitor and admin auth Server Actions give back to their forms. Codes only:
 * the forms turn them into text from src/i18n. Never holds a password.
 */

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'invalid_code'
  | 'validation'
  | 'rate_limited'
  | 'expired_link'
  | 'unauthorized'
  | 'forbidden'
  | 'server';

export type AuthField =
  | 'email'
  | 'password'
  | 'newPassword'
  | 'confirmPassword'
  | 'fullName'
  | 'phone'
  | 'country'
  | 'acceptTerms'
  | 'code'
  | 'recoveryCode';

/** Values typed so far, sent back so a failed form keeps them. Passwords are never included. */
export type KeptValues = Partial<Record<'email' | 'fullName' | 'phone' | 'country', string>>;

export type FormState =
  | { status: 'idle' }
  | {
      status: 'error';
      code: AuthErrorCode;
      fields?: AuthField[];
      /** Seconds to wait, after a 429. */
      retryAfter?: number;
      values?: KeptValues;
      /** The backend wants a CAPTCHA with the next try (admin login). */
      captchaRequired?: boolean;
      /** Changes on every answer, so the form can move focus to the message again. */
      at: number;
    }
  | { status: 'sent'; at: number }
  /** MFA enrolment done: the recovery codes, shown once and kept nowhere else. */
  | { status: 'enrolled'; recoveryCodes: string[]; next: string; at: number };

export const idleState: FormState = { status: 'idle' };

/** The version of the terms a visitor accepts at signup. */
export const TERMS_VERSION = '2026-12';
