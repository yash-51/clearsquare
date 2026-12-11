import 'server-only';

export function getSiteUrl(): string {
  const configured = process.env.APP_URL;
  if (!configured) throw new Error('APP_URL must be configured for authentication email links.');
  const url = new URL(configured);
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new Error('APP_URL must use HTTPS, except for local development.');
  }
  // Do not derive auth redirect destinations from untrusted request Host headers.
  return url.origin;
}
