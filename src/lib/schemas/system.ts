import { z } from 'zod';
import { adminBookingSchema } from './booking';
import { pageOf, timestampSchema, uuidSchema } from './common';

/** Dashboard and audit log. */

export const dashboardSchema = z.object({
  awaitingAction: z.object({
    pendingConfirmation: z.number().int().min(0),
    cancellationRequests: z.number().int().min(0),
    failedPayments: z.number().int().min(0),
  }),
  recentBookings: z.array(adminBookingSchema).max(10),
  drafts: z
    .array(
      z.object({ type: z.string(), id: uuidSchema, title: z.string(), updatedAt: timestampSchema }),
    )
    .max(20),
});

export const auditLogSchema = z.object({
  id: uuidSchema,
  at: timestampSchema,
  actor: z.object({
    type: z.enum(['admin', 'visitor', 'system']),
    id: z.string().nullable().optional(),
    /** The admin's name, "Visitor" or "System": never an email address. */
    label: z.string().max(120),
  }),
  action: z.string(),
  entityType: z.string().nullable().optional(),
  entityId: z.string().nullable().optional(),
  changes: z
    .array(
      z.object({
        path: z.string(),
        from: z.unknown().optional(),
        to: z.unknown().optional(),
        /** The value is a secret or personal data: the backend left it out. */
        redacted: z.boolean().optional(),
      }),
    )
    .optional(),
  ipPrefix: z.string().nullable().optional(),
  userAgent: z.string().max(200).nullable().optional(),
  requestId: z.string(),
  outcome: z.enum(['success', 'failure']),
});
export const auditLogPageSchema = pageOf(auditLogSchema);

export type Dashboard = z.infer<typeof dashboardSchema>;
export const AUDIT_ACTOR_TYPES = ['admin', 'visitor', 'system'] as const;
export const AUDIT_OUTCOMES = ['success', 'failure'] as const;

export type AuditLog = z.infer<typeof auditLogSchema>;
export type AuditLogPage = z.infer<typeof auditLogPageSchema>;
