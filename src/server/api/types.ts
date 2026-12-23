import 'server-only';
import type {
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
 * method may throw `BackendError`. Bookings, payments, admin sales and the
 * audit log join this interface in their own steps.
 */

/** Who is calling, for rate limits and logs. Never holds personal data. */
export interface CallContext {
  clientIp?: string;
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

export interface BackendApi {
  auth: VisitorAuthApi;
  adminAuth: AdminAuthApi;
  public: PublicApi;
  admin: AdminContentApi;
  /** Only the mock has this; the real backend serves images from MEDIA_HOST. */
  mockFiles?: MockFiles;
}
