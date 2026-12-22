/** Runs once when the server starts. A bad configuration stops it here. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { serverEnv } = await import('./server/env');
    serverEnv();
  }
}
