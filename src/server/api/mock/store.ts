import 'server-only';
import type { z } from 'zod';
import type {
  AdminHomepageSection,
  AdminSiteSettings,
  destinationInputSchema,
  faqInputSchema,
  guideInputSchema,
  Media,
  packageInputSchema,
  pageInputSchema,
  routeInputSchema,
  testimonialInputSchema,
  Visitor,
} from '@/lib/schemas';
import type { Meta } from './collection';

/** What the mock keeps in memory. Tokens and codes are stored only as digests. */

export type DestinationRecord = z.output<typeof destinationInputSchema> & Meta;
export type RouteRecord = z.output<typeof routeInputSchema> & Meta;
export type GuideRecord = z.output<typeof guideInputSchema> & Meta;
export type PackageRecord = z.output<typeof packageInputSchema> & Meta;
export type PageRecord = z.output<typeof pageInputSchema> & Meta;
export type FaqRecord = z.output<typeof faqInputSchema> & Meta;
export type TestimonialRecord = z.output<typeof testimonialInputSchema> & Meta;

export interface DepartureRecord {
  id: string;
  packageId: string;
  startDate: string;
  seatsTotal: number;
  seatsHeld: number;
  seatsBooked: number;
  status: 'open' | 'closed' | 'cancelled';
  version: number;
}

export type MediaRecord = Omit<Media, 'usedBy'>;

export type VisitorRecord = Visitor & { passwordHash: string };

export interface AdminRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  status: 'active' | 'disabled';
  createdAt: string;
  lastLoginAt: string | null;
  mfaEnrolled: boolean;
  totpSecret: string | null;
  /** The last TOTP step accepted: codes at or before it are replays. */
  lastTotpStep: number;
  recoveryCodeDigests: string[];
  /** A move to a new authenticator app, waiting for a code from the new app. */
  pendingRotation?: { secret: string; expiresAt: number } | null;
}

export type SessionKind = 'visitor' | 'admin';

export interface SessionRecord {
  id: string;
  kind: SessionKind;
  userId: string;
  createdAt: number;
  lastSeenAt: number;
  absoluteExpiresAt: number;
  revoked: boolean;
  reauthUntil: number | null;
  /** How the last re-auth was made: moving to a new authenticator needs a code. */
  reauthWith?: 'password' | 'code' | null;
  userAgent?: string;
  ipPrefix?: string | null;
}

export interface AccessRecord {
  sessionId: string;
  expiresAt: number;
}

export interface RefreshRecord {
  sessionId: string;
  expiresAt: number;
  /** Set when rotated; reuse within the grace window gets the same new pair. */
  rotatedAt: number | null;
  replacement: { accessToken: string; refreshToken: string } | null;
}

export interface MfaChallengeRecord {
  adminId: string;
  expiresAt: number;
  attempts: number;
  pendingSecret: string | null;
}

export interface EmailTokenRecord {
  visitorId: string;
  kind: 'verify' | 'reset';
  expiresAt: number;
}

/** Messages the real backend would email. Kept so tests and dev tools can read them. */
export interface OutboxMessage {
  to: string;
  kind: 'verify' | 'reset' | 'signup_existing';
  token: string | null;
}

export interface AuthStore {
  visitors: Map<string, VisitorRecord>;
  admins: Map<string, AdminRecord>;
  sessions: Map<string, SessionRecord>;
  access: Map<string, AccessRecord>;
  refresh: Map<string, RefreshRecord>;
  challenges: Map<string, MfaChallengeRecord>;
  emailTokens: Map<string, EmailTokenRecord>;
  /** Failure times per key, for rate limits. */
  failures: Map<string, number[]>;
  outbox: OutboxMessage[];
}

export interface ContentState {
  siteSettings: AdminSiteSettings;
  homepage: AdminHomepageSection[];
  media: Map<string, MediaRecord>;
  departures: Map<string, DepartureRecord>;
}
