import 'server-only';
import type {
  AdminBooking,
  AdminVisitorDetail,
  AdminVisitorSummary,
  Booking,
  BookingStatus,
  BookingStatusChange,
  CreateBookingRequest,
  CreatePaymentRequest,
  Money,
  Payment,
  PaymentStart,
  PaymentStatus,
  PaymentStatusValue,
  Quote,
  QuoteRequest,
  FaqOrder,
  MediaUpdate,
  AdminDeparture,
  DepartureInput,
  DepartureUpdate,
  Media,
  AdminDestination,
  AdminFaq,
  AdminGuide,
  AdminHomepageSection,
  AdminMe,
  AdminPackage,
  AdminPage,
  AdminRoute,
  AdminSession,
  AuditLog,
  ChangePasswordRequest,
  MfaRotateConfirmRequest,
  RecoveryCodes,
  SessionInfo,
  AdminSiteSettings,
  AdminTestimonial,
  ContentStatus,
  DestinationInput,
  DestinationUpdate,
  Difficulty,
  EmailRequest,
  FaqInput,
  FaqUpdate,
  GuideInput,
  GuideUpdate,
  HomepageOrderRequest,
  HomepageSectionType,
  LoginRequest,
  MfaChallenge,
  MfaEnrolment,
  MfaEnrolResult,
  MfaVerifyRequest,
  PackageInput,
  PackageUpdate,
  Page,
  PageInput,
  PageUpdate,
  PublicDestination,
  PublicDestinationDetail,
  PublicFaq,
  PublicGuide,
  PublicGuideDetail,
  PublicHomepageSection,
  PublicPackageDetail,
  PublicPackageSummary,
  PublicPage,
  PublicSiteSettings,
  PublicTestimonial,
  ReauthRequest,
  ReauthResult,
  Region,
  ResetPasswordRequest,
  RouteInput,
  RouteUpdate,
  SignupRequest,
  SiteSettingsUpdate,
  Sitemap,
  StatusAction,
  TestimonialInput,
  TestimonialUpdate,
  TokenPair,
  Visitor,
  VisitorSession,
} from '@/lib/schemas';

/**
 * The backend as the Next.js server sees it. Two implementations: `http`
 * (chautari-backend) and `mock` (in memory, for development and tests).
 * Pages and actions get one from `getApi()` and never know which.
 *
 * Methods that need a signed-in user take the access token first. Every
 * method may throw `BackendError`.
 */

/** Who is calling, for rate limits and logs. Never holds personal data. */
export interface CallContext {
  clientIp?: string;
  /** Cut to 200 characters; shown in the audit log and the sessions list. */
  userAgent?: string;
  requestId?: string;
}

export interface VisitorAuthApi {
  /** Always resolves the same way, whether the email exists or not. */
  signup(input: SignupRequest, ctx?: CallContext): Promise<void>;
  verifyEmail(token: string, ctx?: CallContext): Promise<void>;
  resendVerification(input: EmailRequest, ctx?: CallContext): Promise<void>;
  login(input: LoginRequest, ctx?: CallContext): Promise<VisitorSession>;
  refresh(refreshToken: string, ctx?: CallContext): Promise<TokenPair>;
  logout(refreshToken: string, ctx?: CallContext): Promise<void>;
  me(accessToken: string, ctx?: CallContext): Promise<Visitor>;
  /** Always resolves the same way, whether the email exists or not. */
  forgotPassword(input: EmailRequest, ctx?: CallContext): Promise<void>;
  resetPassword(input: ResetPasswordRequest, ctx?: CallContext): Promise<void>;
}

export interface AdminAuthApi {
  /** Password step: never a session, only an MFA challenge. */
  login(input: LoginRequest, ctx?: CallContext): Promise<MfaChallenge>;
  mfaVerify(input: MfaVerifyRequest, ctx?: CallContext): Promise<AdminSession>;
  mfaEnrolStart(mfaToken: string, ctx?: CallContext): Promise<MfaEnrolment>;
  mfaEnrolConfirm(
    input: { mfaToken: string; code: string },
    ctx?: CallContext,
  ): Promise<MfaEnrolResult>;
  refresh(refreshToken: string, ctx?: CallContext): Promise<TokenPair>;
  logout(refreshToken: string, ctx?: CallContext): Promise<void>;
  me(accessToken: string, ctx?: CallContext): Promise<AdminMe>;
  reauth(accessToken: string, input: ReauthRequest, ctx?: CallContext): Promise<ReauthResult>;

  // My security. The backend writes an audit entry for each.
  /**
   * 422 validation with a `currentPassword` field (`incorrect`) or a
   * `newPassword` field (`reused`). Signs out every other session.
   */
  changePassword(
    accessToken: string,
    input: ChangePasswordRequest,
    ctx?: CallContext,
  ): Promise<void>;
  /** Needs a fresh re-auth (403 reauth_required). The old codes stop working. */
  newRecoveryCodes(accessToken: string, ctx?: CallContext): Promise<RecoveryCodes>;
  /** This admin's live sessions; `current` marks the one making the call. */
  listSessions(accessToken: string, ctx?: CallContext): Promise<SessionInfo[]>;
  /** 404 when it is not one of this admin's live sessions; 409 invalid_state for the current one. */
  revokeSession(accessToken: string, id: string, ctx?: CallContext): Promise<void>;
  /** Signs out every session of this admin except the current one. */
  revokeOtherSessions(accessToken: string, ctx?: CallContext): Promise<void>;
  /**
   * Starts a move to a new authenticator app. Needs a fresh re-auth made with
   * a code from the current app (403 reauth_required otherwise). The current
   * app keeps working until the move is confirmed; an unconfirmed move lapses
   * after 10 minutes.
   */
  mfaRotateStart(accessToken: string, ctx?: CallContext): Promise<MfaEnrolment>;
  /**
   * 422 validation (`code`) for a wrong code; 409 invalid_state when no move
   * is waiting or it lapsed. On success the old app stops working.
   */
  mfaRotateConfirm(
    accessToken: string,
    input: MfaRotateConfirmRequest,
    ctx?: CallContext,
  ): Promise<void>;
}

export interface AuditLogQuery extends SearchQuery {
  actorType?: 'admin' | 'visitor' | 'system';
  /** An action or the start of one, such as `admin.login`. */
  action?: string;
  entityType?: string;
  outcome?: 'success' | 'failure';
  /** ISO timestamps; `to` is exclusive. */
  from?: string;
  to?: string;
}

/** Read only: entries are never changed or deleted through the API. */
export interface AdminAuditApi {
  list(token: string, query: AuditLogQuery): Promise<Page<AuditLog>>;
  get(token: string, id: string): Promise<AuditLog>;
}

export interface PageQuery {
  page?: number;
  pageSize?: number;
}
export interface SearchQuery extends PageQuery {
  q?: string;
  sort?: string;
}
export interface PublicDestinationQuery extends SearchQuery {
  region?: string;
  difficulty?: Difficulty;
  minDays?: number;
  maxDays?: number;
  budgetMax?: number;
  currency?: 'NPR' | 'USD';
}
export interface PublicPackageQuery extends SearchQuery {
  destination?: string;
  region?: string;
}
export interface PublicGuideQuery extends SearchQuery {
  destination?: string;
  language?: string;
}
export interface PublicFaqQuery {
  scope?: 'general' | 'destination' | 'package';
  slug?: string;
}
export interface PublicTestimonialQuery extends PageQuery {
  destination?: string;
}

export interface PublicApi {
  siteSettings(): Promise<PublicSiteSettings>;
  homepage(): Promise<PublicHomepageSection[]>;
  regions(): Promise<Region[]>;
  listDestinations(query: PublicDestinationQuery): Promise<Page<PublicDestination>>;
  getDestination(slug: string): Promise<PublicDestinationDetail | null>;
  listPackages(query: PublicPackageQuery): Promise<Page<PublicPackageSummary>>;
  getPackage(slug: string): Promise<PublicPackageDetail | null>;
  listGuides(query: PublicGuideQuery): Promise<Page<PublicGuide>>;
  getGuide(slug: string): Promise<PublicGuideDetail | null>;
  getPage(slug: string): Promise<PublicPage | null>;
  listFaqs(query: PublicFaqQuery): Promise<PublicFaq[]>;
  listTestimonials(query: PublicTestimonialQuery): Promise<Page<PublicTestimonial>>;
  sitemap(): Promise<Sitemap>;
}

export interface AdminListQuery extends SearchQuery {
  status?: ContentStatus;
  /** Module filters such as regionId or difficulty, passed as query parameters. */
  filters?: Record<string, string | undefined>;
}

/** The same shape for every content module. */
export interface ContentCrud<Admin, Input, Update> {
  list(token: string, query: AdminListQuery): Promise<Page<Admin>>;
  get(token: string, id: string): Promise<Admin>;
  create(token: string, input: Input): Promise<Admin>;
  /** Update carries the version it was based on; a stale one gives 409. */
  update(token: string, id: string, input: Update): Promise<Admin>;
  remove(token: string, id: string): Promise<void>;
  /** Publish, unpublish or archive. Carries the version shown; a stale one gives 409. */
  transition(token: string, id: string, action: StatusAction, version: number): Promise<Admin>;
}

export interface MediaQuery extends SearchQuery {
  /** Only images nothing uses. */
  unused?: boolean;
}
export interface MediaUploadInput {
  file: Blob;
  filename: string;
  defaultAlt?: string;
}

export interface AdminMediaApi {
  list(token: string, query: MediaQuery): Promise<Page<Media>>;
  get(token: string, id: string): Promise<Media>;
  /** The backend checks the real content and re-encodes it; 413 when too large. */
  upload(token: string, input: MediaUploadInput): Promise<Media>;
  /** Default alt text and credit. 409 version_conflict when stale. */
  update(token: string, id: string, input: MediaUpdate): Promise<Media>;
  /** Only unused images (409 in_use otherwise); the backend asks for a fresh re-auth. */
  remove(token: string, id: string): Promise<void>;
}

/** Mock mode only: the bytes of images uploaded to the in-memory backend. */
export interface MockFiles {
  get(id: string): { data: Uint8Array; mimeType: string } | null;
}

/** A package's dates. Each is saved on its own, with its own version. */
export interface AdminDeparturesApi {
  /** Every departure of the package, by date. */
  list(token: string, packageId: string): Promise<AdminDeparture[]>;
  create(token: string, packageId: string, input: DepartureInput): Promise<AdminDeparture>;
  update(token: string, id: string, input: DepartureUpdate): Promise<AdminDeparture>;
  /** 409 in_use when any seat is booked or held: cancel it instead. */
  remove(token: string, id: string): Promise<void>;
}

export interface AdminContentApi {
  destinations: ContentCrud<AdminDestination, DestinationInput, DestinationUpdate>;
  routes: ContentCrud<AdminRoute, RouteInput, RouteUpdate>;
  guides: ContentCrud<AdminGuide, GuideInput, GuideUpdate>;
  packages: ContentCrud<AdminPackage, PackageInput, PackageUpdate>;
  departures: AdminDeparturesApi;
  pages: ContentCrud<AdminPage, PageInput, PageUpdate>;
  faqs: ContentCrud<AdminFaq, FaqInput, FaqUpdate> & {
    /** Positions 0…n-1 in the order given. 409 version_conflict if any FAQ changed meanwhile. */
    order(token: string, order: FaqOrder): Promise<void>;
  };
  testimonials: ContentCrud<AdminTestimonial, TestimonialInput, TestimonialUpdate>;
  media: AdminMediaApi;
  siteSettings: {
    get(token: string): Promise<AdminSiteSettings>;
    put(token: string, input: SiteSettingsUpdate): Promise<AdminSiteSettings>;
  };
  homepage: {
    get(token: string): Promise<AdminHomepageSection[]>;
    updateSection(
      token: string,
      type: HomepageSectionType,
      input: { version: number; data: unknown },
    ): Promise<AdminHomepageSection>;
    order(token: string, input: HomepageOrderRequest): Promise<void>;
  };
}

// ---------------------------------------------------------------- bookings and payments

export interface MyBookingsQuery extends PageQuery {
  sort?: '-createdAt' | 'departureDate';
}

/**
 * The signed-in visitor's bookings. Requests never carry a price: the backend
 * prices the quote and charges the stored total. Another visitor's booking
 * number answers 404, exactly like an unknown one.
 */
export interface BookingsApi {
  /** 201 with a quote valid for 15 minutes. 409 sold_out, not_enough_seats or departure_cancelled. */
  quote(token: string, input: QuoteRequest, ctx?: CallContext): Promise<Quote>;
  /**
   * Books from a quote and holds the seats. The same key and body give the same
   * booking; the same key with another body gives 409 idempotency_mismatch.
   * 409 quote_expired, sold_out, not_enough_seats or departure_cancelled.
   */
  create(
    token: string,
    input: CreateBookingRequest,
    idempotencyKey: string,
    ctx?: CallContext,
  ): Promise<Booking>;
  listMine(token: string, query: MyBookingsQuery): Promise<Page<Booking>>;
  getMine(token: string, bookingNumber: string): Promise<Booking>;
  /** Only while unpaid (pending_payment); the seats go back. Else 409 invalid_state. */
  cancel(token: string, bookingNumber: string): Promise<Booking>;
  /** Only while confirmed; the owner decides. Else 409 invalid_state. */
  requestCancellation(
    token: string,
    bookingNumber: string,
    input: { reason: string },
  ): Promise<Booking>;
}

export interface PaymentsApi {
  /**
   * Starts a hosted checkout for the booking's stored total (the body has no
   * amount). The same key gives the same checkout. 409 invalid_state when the
   * booking is not waiting for payment.
   */
  start(
    token: string,
    input: CreatePaymentRequest,
    idempotencyKey: string,
    ctx?: CallContext,
  ): Promise<PaymentStart>;
  /**
   * Records the provider's return redirect. Never proof of payment: the status
   * changes only after a verified webhook or a server-to-server lookup.
   */
  recordReturn(
    paymentId: string,
    params: Record<string, string>,
    ctx?: CallContext,
  ): Promise<PaymentStatus>;
}

export interface AdminBookingsQuery extends SearchQuery {
  status?: BookingStatus;
  packageId?: string;
  departureFrom?: string;
  departureTo?: string;
}
export interface AdminPaymentsQuery extends SearchQuery {
  status?: PaymentStatusValue;
}
export interface AdminVisitorsQuery extends SearchQuery {
  status?: 'active' | 'disabled';
}

/** Bookings, payments (read only) and visitors (minimal personal data). */
export interface AdminSalesApi {
  bookings: {
    list(token: string, query: AdminBookingsQuery): Promise<Page<AdminBooking>>;
    get(token: string, id: string): Promise<AdminBooking>;
    /**
     * Only a move in `allowedTransitions`, else 409 invalid_state; a stale
     * version gives 409 version_conflict. Cancelling a confirmed booking needs
     * a fresh re-auth (403 reauth_required).
     */
    changeStatus(token: string, id: string, input: BookingStatusChange): Promise<AdminBooking>;
  };
  payments: {
    list(token: string, query: AdminPaymentsQuery): Promise<Page<Payment>>;
    get(token: string, id: string): Promise<Payment>;
  };
  visitors: {
    list(token: string, query: AdminVisitorsQuery): Promise<Page<AdminVisitorSummary>>;
    get(token: string, id: string): Promise<AdminVisitorDetail>;
    /** Disabling needs a fresh re-auth and signs the visitor out everywhere. */
    setStatus(
      token: string,
      id: string,
      action: 'disable' | 'enable',
    ): Promise<AdminVisitorSummary>;
  };
}

/** What the mock's test checkout page shows. Nothing personal. */
export interface MockCheckoutView {
  paymentId: string;
  bookingNumber: string;
  packageTitle: string;
  amount: Money;
  status: PaymentStatusValue;
  expiresAt: string;
}
export type MockCheckoutOutcome = 'paid' | 'failed' | 'cancelled' | 'pending';

/**
 * Mock mode only: plays the payment provider. `complete` acts like the
 * provider's signed webhook (the only thing that marks a payment paid) and
 * returns the address the provider would send the browser back to.
 */
export interface MockCheckout {
  get(paymentId: string): Promise<MockCheckoutView | null>;
  complete(paymentId: string, outcome: MockCheckoutOutcome): Promise<{ returnUrl: string }>;
}

export interface BackendApi {
  auth: VisitorAuthApi;
  adminAuth: AdminAuthApi;
  public: PublicApi;
  admin: AdminContentApi;
  bookings: BookingsApi;
  payments: PaymentsApi;
  sales: AdminSalesApi;
  audit: AdminAuditApi;
  /** Only the mock has this; the real backend serves images from MEDIA_HOST. */
  mockFiles?: MockFiles;
  /** Only the mock has this; the real checkout is the provider's own page. */
  mockCheckout?: MockCheckout;
}
