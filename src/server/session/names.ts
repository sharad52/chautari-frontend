/**
 * Session cookie names. No `server-only` here because Proxy needs them to
 * check, optimistically, whether a session cookie is present. The names are
 * not secret; the values are, and only server code reads those.
 */
export function cookieNames(isProduction: boolean) {
  const p = isProduction ? '__Host-' : '';
  return {
    visitor: { access: `${p}hst_v_at`, refresh: `${p}hst_v_rt` },
    admin: { access: `${p}hst_a_at`, refresh: `${p}hst_a_rt`, mfa: `${p}hst_a_mfa` },
  } as const;
}
