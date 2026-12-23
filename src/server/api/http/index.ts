import 'server-only';
import { z } from 'zod';
import {
  adminBookingPageSchema,
  auditLogPageSchema,
  auditLogSchema,
  recoveryCodesSchema,
  sessionInfoSchema,
  adminBookingSchema,
  adminVisitorDetailSchema,
  adminVisitorPageSchema,
  adminVisitorSummarySchema,
  bookingPageSchema,
  bookingSchema,
  paymentPageSchema,
  paymentSchema,
  paymentStartSchema,
  paymentStatusSchema,
  quoteSchema,
  adminDestinationPageSchema,
  mediaPageSchema,
  mediaSchema,
  adminDestinationSchema,
  adminFaqPageSchema,
  adminFaqSchema,
  adminGuidePageSchema,
  adminGuideSchema,
  adminHomepageSectionSchema,
  adminMeSchema,
  adminPackagePageSchema,
  adminPackageSchema,
  adminPagePageSchema,
  adminPageSchema,
  adminRoutePageSchema,
  adminRouteSchema,
  adminSessionSchema,
  adminSiteSettingsSchema,
  adminDepartureSchema,
  adminTestimonialPageSchema,
  adminTestimonialSchema,
  mfaChallengeSchema,
  mfaEnrolmentSchema,
  mfaEnrolResultSchema,
  publicDestinationDetailSchema,
  publicDestinationPageSchema,
  publicFaqSchema,
  publicGuideDetailSchema,
  publicGuidePageSchema,
  publicHomepageSectionSchema,
  publicPackageDetailSchema,
  publicPackagePageSchema,
  publicPageSchema,
  publicSiteSettingsSchema,
  publicTestimonialPageSchema,
  reauthResultSchema,
  regionSchema,
  sitemapSchema,
  tokenPairSchema,
  visitorSchema,
  visitorSessionSchema,
} from '@/lib/schemas';
import type { AdminContentApi, AdminListQuery, BackendApi, ContentCrud } from '../types';
import {
  createHttpClient,
  path,
  type HttpClient,
  type HttpClientOptions,
  type Query,
} from './client';

/** BackendApi over HTTP to chautari-backend. Every response is checked with Zod. */

function listQuery(query: AdminListQuery): Query {
  const { filters, ...rest } = query;
  return { ...rest, ...filters };
}

function crud<Admin, Input, Update>(
  http: HttpClient,
  base: string,
  item: z.ZodType<Admin>,
  page: z.ZodType<{
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    items: Admin[];
  }>,
): ContentCrud<Admin, Input, Update> {
  return {
    list: (token, query) =>
      http.call(page, { method: 'GET', path: base, token, query: listQuery(query) }),
    get: (token, id) => http.call(item, { method: 'GET', path: `${base}${path`/${id}`}`, token }),
    create: (token, input) => http.call(item, { method: 'POST', path: base, token, body: input }),
    update: (token, id, input) =>
      http.call(item, { method: 'PATCH', path: `${base}${path`/${id}`}`, token, body: input }),
    remove: (token, id) =>
      http.callVoid({ method: 'DELETE', path: `${base}${path`/${id}`}`, token }),
    transition: (token, id, action, version) =>
      http.call(item, {
        method: 'POST',
        path: `${base}${path`/${id}/${action}`}`,
        token,
        body: { version },
      }),
  };
}

export function createHttpApi(options: HttpClientOptions): BackendApi {
  const http = createHttpClient(options);

  const admin: AdminContentApi = {
    destinations: crud(
      http,
      '/admin/destinations',
      adminDestinationSchema,
      adminDestinationPageSchema,
    ),
    routes: crud(http, '/admin/routes', adminRouteSchema, adminRoutePageSchema),
    guides: crud(http, '/admin/guides', adminGuideSchema, adminGuidePageSchema),
    packages: crud(http, '/admin/packages', adminPackageSchema, adminPackagePageSchema),
    departures: {
      list: (token, packageId) =>
        http.call(z.array(adminDepartureSchema), {
          method: 'GET',
          path: path`/admin/packages/${packageId}/departures`,
          token,
        }),
      create: (token, packageId, input) =>
        http.call(adminDepartureSchema, {
          method: 'POST',
          path: path`/admin/packages/${packageId}/departures`,
          token,
          body: input,
        }),
      update: (token, id, input) =>
        http.call(adminDepartureSchema, {
          method: 'PATCH',
          path: path`/admin/departures/${id}`,
          token,
          body: input,
        }),
      remove: (token, id) =>
        http.callVoid({ method: 'DELETE', path: path`/admin/departures/${id}`, token }),
    },
    pages: crud(http, '/admin/pages', adminPageSchema, adminPagePageSchema),
    faqs: {
      ...crud(http, '/admin/faqs', adminFaqSchema, adminFaqPageSchema),
      order: (token, order) =>
        http.callVoid({ method: 'PUT', path: '/admin/faqs/order', token, body: order }),
    },
    testimonials: crud(
      http,
      '/admin/testimonials',
      adminTestimonialSchema,
      adminTestimonialPageSchema,
    ),
    media: {
      list: (token, query) =>
        http.call(mediaPageSchema, {
          method: 'GET',
          path: '/admin/media',
          token,
          query: { ...query },
        }),
      get: (token, id) =>
        http.call(mediaSchema, { method: 'GET', path: path`/admin/media/${id}`, token }),
      upload: (token, input) => {
        const form = new FormData();
        form.set('file', input.file, input.filename);
        if (input.defaultAlt) form.set('defaultAlt', input.defaultAlt);
        return http.call(mediaSchema, { method: 'POST', path: '/admin/media', token, form });
      },
      update: (token, id, input) =>
        http.call(mediaSchema, {
          method: 'PATCH',
          path: path`/admin/media/${id}`,
          token,
          body: input,
        }),
      remove: (token, id) =>
        http.callVoid({ method: 'DELETE', path: path`/admin/media/${id}`, token }),
    },
    siteSettings: {
      get: (token) =>
        http.call(adminSiteSettingsSchema, { method: 'GET', path: '/admin/site-settings', token }),
      put: (token, input) =>
        http.call(adminSiteSettingsSchema, {
          method: 'PUT',
          path: '/admin/site-settings',
          token,
          body: input,
        }),
    },
    homepage: {
      get: (token) =>
        http.call(z.array(adminHomepageSectionSchema), {
          method: 'GET',
          path: '/admin/homepage',
          token,
        }),
      updateSection: (token, type, input) =>
        http.call(adminHomepageSectionSchema, {
          method: 'PATCH',
          path: path`/admin/homepage/sections/${type}`,
          token,
          body: input,
        }),
      order: (token, input) =>
        http.callVoid({ method: 'PUT', path: '/admin/homepage/order', token, body: input }),
    },
  };

  return {
    auth: {
      signup: (input, ctx) =>
        http.callVoid({ method: 'POST', path: '/auth/signup', body: input, ctx }),
      verifyEmail: (token, ctx) =>
        http.callVoid({ method: 'POST', path: '/auth/verify-email', body: { token }, ctx }),
      resendVerification: (input, ctx) =>
        http.callVoid({ method: 'POST', path: '/auth/resend-verification', body: input, ctx }),
      login: (input, ctx) =>
        http.call(visitorSessionSchema, { method: 'POST', path: '/auth/login', body: input, ctx }),
      refresh: (refreshToken, ctx) =>
        http.call(tokenPairSchema, {
          method: 'POST',
          path: '/auth/refresh',
          body: { refreshToken },
          ctx,
        }),
      logout: (refreshToken, ctx) =>
        http.callVoid({ method: 'POST', path: '/auth/logout', body: { refreshToken }, ctx }),
      me: (token, ctx) => http.call(visitorSchema, { method: 'GET', path: '/auth/me', token, ctx }),
      forgotPassword: (input, ctx) =>
        http.callVoid({ method: 'POST', path: '/auth/forgot-password', body: input, ctx }),
      resetPassword: (input, ctx) =>
        http.callVoid({ method: 'POST', path: '/auth/reset-password', body: input, ctx }),
    },
    adminAuth: {
      login: (input, ctx) =>
        http.call(mfaChallengeSchema, {
          method: 'POST',
          path: '/admin/auth/login',
          body: input,
          ctx,
        }),
      mfaVerify: (input, ctx) =>
        http.call(adminSessionSchema, {
          method: 'POST',
          path: '/admin/auth/mfa/verify',
          body: input,
          ctx,
        }),
      mfaEnrolStart: (mfaToken, ctx) =>
        http.call(mfaEnrolmentSchema, {
          method: 'POST',
          path: '/admin/auth/mfa/enrol',
          body: { mfaToken },
          ctx,
        }),
      mfaEnrolConfirm: (input, ctx) =>
        http.call(mfaEnrolResultSchema, {
          method: 'POST',
          path: '/admin/auth/mfa/enrol/confirm',
          body: input,
          ctx,
        }),
      refresh: (refreshToken, ctx) =>
        http.call(tokenPairSchema, {
          method: 'POST',
          path: '/admin/auth/refresh',
          body: { refreshToken },
          ctx,
        }),
      logout: (refreshToken, ctx) =>
        http.callVoid({ method: 'POST', path: '/admin/auth/logout', body: { refreshToken }, ctx }),
      me: (token, ctx) =>
        http.call(adminMeSchema, { method: 'GET', path: '/admin/auth/me', token, ctx }),
      reauth: (token, input, ctx) =>
        http.call(reauthResultSchema, {
          method: 'POST',
          path: '/admin/auth/reauth',
          token,
          body: input,
          ctx,
        }),
      changePassword: (token, input, ctx) =>
        http.callVoid({ method: 'POST', path: '/admin/auth/password', token, body: input, ctx }),
      newRecoveryCodes: (token, ctx) =>
        http.call(recoveryCodesSchema, {
          method: 'POST',
          path: '/admin/auth/mfa/recovery-codes',
          token,
          ctx,
        }),
      listSessions: (token, ctx) =>
        http.call(z.array(sessionInfoSchema), {
          method: 'GET',
          path: '/admin/auth/sessions',
          token,
          ctx,
        }),
      revokeSession: (token, id, ctx) =>
        http.callVoid({ method: 'DELETE', path: path`/admin/auth/sessions/${id}`, token, ctx }),
      revokeOtherSessions: (token, ctx) =>
        http.callVoid({
          method: 'POST',
          path: '/admin/auth/sessions/revoke-others',
          token,
          ctx,
        }),
      mfaRotateStart: (token, ctx) =>
        http.call(mfaEnrolmentSchema, {
          method: 'POST',
          path: '/admin/auth/mfa/rotate',
          token,
          ctx,
        }),
      mfaRotateConfirm: (token, input, ctx) =>
        http.callVoid({
          method: 'POST',
          path: '/admin/auth/mfa/rotate/confirm',
          token,
          body: input,
          ctx,
        }),
    },
    audit: {
      list: (token, query) =>
        http.call(auditLogPageSchema, {
          method: 'GET',
          path: '/admin/audit-logs',
          token,
          query: { ...query },
        }),
      get: (token, id) =>
        http.call(auditLogSchema, { method: 'GET', path: path`/admin/audit-logs/${id}`, token }),
    },
    public: {
      siteSettings: () =>
        http.call(publicSiteSettingsSchema, { method: 'GET', path: '/public/site-settings' }),
      homepage: () =>
        http.call(z.array(publicHomepageSectionSchema), {
          method: 'GET',
          path: '/public/homepage',
        }),
      regions: () => http.call(z.array(regionSchema), { method: 'GET', path: '/public/regions' }),
      listDestinations: (query) =>
        http.call(publicDestinationPageSchema, {
          method: 'GET',
          path: '/public/destinations',
          query: { ...query },
        }),
      getDestination: (slug) =>
        http.callOrNull(publicDestinationDetailSchema, {
          method: 'GET',
          path: path`/public/destinations/${slug}`,
        }),
      listPackages: (query) =>
        http.call(publicPackagePageSchema, {
          method: 'GET',
          path: '/public/packages',
          query: { ...query },
        }),
      getPackage: (slug) =>
        http.callOrNull(publicPackageDetailSchema, {
          method: 'GET',
          path: path`/public/packages/${slug}`,
        }),
      listGuides: (query) =>
        http.call(publicGuidePageSchema, {
          method: 'GET',
          path: '/public/guides',
          query: { ...query },
        }),
      getGuide: (slug) =>
        http.callOrNull(publicGuideDetailSchema, {
          method: 'GET',
          path: path`/public/guides/${slug}`,
        }),
      getPage: (slug) =>
        http.callOrNull(publicPageSchema, { method: 'GET', path: path`/public/pages/${slug}` }),
      listFaqs: (query) =>
        http.call(z.array(publicFaqSchema), {
          method: 'GET',
          path: '/public/faqs',
          query: { ...query },
        }),
      listTestimonials: (query) =>
        http.call(publicTestimonialPageSchema, {
          method: 'GET',
          path: '/public/testimonials',
          query: { ...query },
        }),
      sitemap: () => http.call(sitemapSchema, { method: 'GET', path: '/public/sitemap' }),
    },
    admin,
    bookings: {
      quote: (token, input, ctx) =>
        http.call(quoteSchema, {
          method: 'POST',
          path: '/bookings/quote',
          token,
          body: input,
          ctx,
        }),
      create: (token, input, idempotencyKey, ctx) =>
        http.call(bookingSchema, {
          method: 'POST',
          path: '/bookings',
          token,
          body: input,
          idempotencyKey,
          ctx,
        }),
      listMine: (token, query) =>
        http.call(bookingPageSchema, {
          method: 'GET',
          path: '/bookings',
          token,
          query: { ...query },
        }),
      getMine: (token, bookingNumber) =>
        http.call(bookingSchema, { method: 'GET', path: path`/bookings/${bookingNumber}`, token }),
      cancel: (token, bookingNumber) =>
        http.call(bookingSchema, {
          method: 'POST',
          path: path`/bookings/${bookingNumber}/cancel`,
          token,
        }),
      requestCancellation: (token, bookingNumber, input) =>
        http.call(bookingSchema, {
          method: 'POST',
          path: path`/bookings/${bookingNumber}/cancellation-request`,
          token,
          body: input,
        }),
    },
    payments: {
      start: (token, input, idempotencyKey, ctx) =>
        http.call(paymentStartSchema, {
          method: 'POST',
          path: '/payments',
          token,
          body: input,
          idempotencyKey,
          ctx,
        }),
      recordReturn: (paymentId, params, ctx) =>
        http.call(paymentStatusSchema, {
          method: 'POST',
          path: path`/payments/${paymentId}/return`,
          body: params,
          ctx,
        }),
    },
    sales: {
      bookings: {
        list: (token, query) =>
          http.call(adminBookingPageSchema, {
            method: 'GET',
            path: '/admin/bookings',
            token,
            query: { ...query },
          }),
        get: (token, id) =>
          http.call(adminBookingSchema, {
            method: 'GET',
            path: path`/admin/bookings/${id}`,
            token,
          }),
        changeStatus: (token, id, input) =>
          http.call(adminBookingSchema, {
            method: 'POST',
            path: path`/admin/bookings/${id}/status`,
            token,
            body: input,
          }),
      },
      payments: {
        list: (token, query) =>
          http.call(paymentPageSchema, {
            method: 'GET',
            path: '/admin/payments',
            token,
            query: { ...query },
          }),
        get: (token, id) =>
          http.call(paymentSchema, { method: 'GET', path: path`/admin/payments/${id}`, token }),
      },
      visitors: {
        list: (token, query) =>
          http.call(adminVisitorPageSchema, {
            method: 'GET',
            path: '/admin/visitors',
            token,
            query: { ...query },
          }),
        get: (token, id) =>
          http.call(adminVisitorDetailSchema, {
            method: 'GET',
            path: path`/admin/visitors/${id}`,
            token,
          }),
        setStatus: (token, id, action) =>
          http.call(adminVisitorSummarySchema, {
            method: 'POST',
            path: path`/admin/visitors/${id}/${action}`,
            token,
          }),
      },
    },
  };
}
