import { z } from 'zod';
import { countryCodeSchema, emailSchema, phoneSchema, timestampSchema } from './common';
import { adminUserSchema, visitorSchema } from './people';

/** Requests and responses of /auth/* and /admin/auth/*. */

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

/** New passwords. The backend also checks them against breached passwords. */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
  .max(PASSWORD_MAX);
/** Passwords being checked: any length, so old rules never lock anyone out. */
const enteredPassword = z.string().min(1, 'Enter your password').max(PASSWORD_MAX);
const opaqueToken = z.string().min(32).max(512);
const captchaToken = z.string().max(2048).optional();
const totpCode = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code');
const recoveryCode = z
  .string()
  .regex(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/, 'Enter a recovery code like ABCDE-23456');

export const signupRequestSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: emailSchema,
  phone: phoneSchema,
  country: countryCodeSchema,
  password: passwordSchema,
  acceptTerms: z.literal(true, { error: 'Accept the terms to continue' }),
  termsVersion: z.string().min(1).max(20),
  captchaToken,
});
export const loginRequestSchema = z.object({
  email: emailSchema,
  password: enteredPassword,
  captchaToken,
});
export const adminLoginRequestSchema = loginRequestSchema;
export const emailRequestSchema = z.object({ email: emailSchema, captchaToken });
export const tokenRequestSchema = z.object({ token: opaqueToken });
export const resetPasswordRequestSchema = z.object({
  token: opaqueToken,
  password: passwordSchema,
});
export const changePasswordRequestSchema = z.object({
  currentPassword: enteredPassword,
  newPassword: passwordSchema,
});
export const passwordConfirmSchema = z.object({ password: enteredPassword });
export const refreshRequestSchema = z.object({ refreshToken: opaqueToken });

export const tokenPairSchema = z.object({
  accessToken: opaqueToken,
  accessTokenExpiresAt: timestampSchema,
  refreshToken: opaqueToken,
  refreshTokenExpiresAt: timestampSchema,
});
export const visitorSessionSchema = tokenPairSchema.extend({ visitor: visitorSchema });
export const adminSessionSchema = tokenPairSchema.extend({ admin: adminUserSchema });

export const mfaChallengeSchema = z.object({
  mfaToken: opaqueToken,
  expiresAt: timestampSchema,
  enrolmentRequired: z.boolean(),
});
export const mfaTokenRequestSchema = z.object({ mfaToken: opaqueToken });
export const mfaVerifyRequestSchema = z
  .object({
    mfaToken: opaqueToken,
    code: totpCode.optional(),
    recoveryCode: recoveryCode.optional(),
  })
  .refine((r) => (r.code === undefined) !== (r.recoveryCode === undefined), {
    message: 'Enter a code or a recovery code',
    path: ['code'],
  });
export const mfaEnrolmentSchema = z.object({
  otpauthUri: z.string().startsWith('otpauth://totp/'),
  secret: z.string().regex(/^[A-Z2-7]{16,64}$/),
});
export const mfaEnrolConfirmRequestSchema = z.object({ mfaToken: opaqueToken, code: totpCode });
export const recoveryCodesSchema = z.object({ recoveryCodes: z.array(z.string()).length(10) });
export const mfaEnrolResultSchema = adminSessionSchema.extend(recoveryCodesSchema.shape);
export const reauthRequestSchema = z
  .object({ password: enteredPassword.optional(), code: totpCode.optional() })
  .refine((r) => (r.password === undefined) !== (r.code === undefined), {
    message: 'Enter your password or a code',
    path: ['password'],
  });
export const reauthResultSchema = z.object({ reauthUntil: timestampSchema });
/** Confirms a move to a new authenticator app with a code from the new app. */
export const mfaRotateConfirmRequestSchema = z.object({ code: totpCode });

export type SignupRequest = z.infer<typeof signupRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type EmailRequest = z.infer<typeof emailRequestSchema>;
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;
export type TokenPair = z.infer<typeof tokenPairSchema>;
export type VisitorSession = z.infer<typeof visitorSessionSchema>;
export type AdminSession = z.infer<typeof adminSessionSchema>;
export type MfaChallenge = z.infer<typeof mfaChallengeSchema>;
export type MfaVerifyRequest = z.infer<typeof mfaVerifyRequestSchema>;
export type MfaEnrolment = z.infer<typeof mfaEnrolmentSchema>;
export type MfaEnrolResult = z.infer<typeof mfaEnrolResultSchema>;
export type ReauthRequest = z.infer<typeof reauthRequestSchema>;
export type ReauthResult = z.infer<typeof reauthResultSchema>;
export type RecoveryCodes = z.infer<typeof recoveryCodesSchema>;
export type MfaRotateConfirmRequest = z.infer<typeof mfaRotateConfirmRequestSchema>;
