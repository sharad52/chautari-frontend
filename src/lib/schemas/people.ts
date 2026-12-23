import { z } from 'zod';
import {
  countryCodeSchema,
  emailSchema,
  pageOf,
  phoneSchema,
  timestampSchema,
  uuidSchema,
} from './common';

/** Visitors and superadmins. Password hashes never appear in any response. */

export const accountStatusSchema = z.enum(['active', 'disabled']);

export const visitorSchema = z.object({
  id: uuidSchema,
  email: emailSchema,
  fullName: z.string().min(2).max(80),
  phone: phoneSchema,
  country: countryCodeSchema,
  emailVerifiedAt: timestampSchema.nullable(),
  status: accountStatusSchema,
  createdAt: timestampSchema,
  lastLoginAt: timestampSchema.nullable().optional(),
});
export const visitorProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  country: countryCodeSchema,
});

/** Minimal personal data for admin lists. */
export const adminVisitorSummarySchema = z.object({
  id: uuidSchema,
  fullName: z.string(),
  email: emailSchema,
  country: countryCodeSchema,
  status: accountStatusSchema,
  bookingCount: z.number().int().min(0),
  createdAt: timestampSchema,
  lastLoginAt: timestampSchema.nullable().optional(),
});
export const adminVisitorDetailSchema = adminVisitorSummarySchema.extend({
  phone: phoneSchema,
  bookingNumbers: z.array(z.string()),
});
export const adminVisitorPageSchema = pageOf(adminVisitorSummarySchema);

export const adminUserSchema = z.object({
  id: uuidSchema,
  email: emailSchema,
  name: z.string(),
  role: z.literal('superadmin'),
  status: accountStatusSchema,
  mfaEnrolled: z.boolean(),
  lastLoginAt: timestampSchema.nullable().optional(),
});
export const adminMeSchema = adminUserSchema.extend({
  idleExpiresAt: timestampSchema,
  absoluteExpiresAt: timestampSchema,
  reauthUntil: timestampSchema.nullable().optional(),
  /** Unused recovery codes, out of 10. */
  recoveryCodesLeft: z.number().int().min(0).max(10).optional(),
});

export const sessionInfoSchema = z.object({
  id: uuidSchema,
  createdAt: timestampSchema,
  lastSeenAt: timestampSchema,
  userAgent: z.string().max(200).optional(),
  ipPrefix: z.string().max(50).optional(),
  current: z.boolean(),
});

export type Visitor = z.infer<typeof visitorSchema>;
export type VisitorProfileUpdate = z.infer<typeof visitorProfileUpdateSchema>;
export type AdminVisitorSummary = z.infer<typeof adminVisitorSummarySchema>;
export type AdminVisitorDetail = z.infer<typeof adminVisitorDetailSchema>;
export type AdminUser = z.infer<typeof adminUserSchema>;
export type AdminMe = z.infer<typeof adminMeSchema>;
export type SessionInfo = z.infer<typeof sessionInfoSchema>;
