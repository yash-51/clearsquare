import 'server-only';

export function hostingLogs() {
  const cloudflareUrl = process.env.CLOUDFLARE_LOGS_URL?.trim();
  return cloudflareUrl
    ? { provider: 'Cloudflare', label: 'Cloudflare Worker logs', url: cloudflareUrl }
    : { provider: 'Vercel', label: 'Vercel Runtime Logs', url: 'https://vercel.com/dashboard' };
}
