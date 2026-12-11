import { PUBLIC_SITE_ORIGIN } from '@/lib/public-site';

/** Use the public hostname so QR codes never depend on the hostname of a preview. */
export function buyerShareUrl(
  publicId: string,
  configuredOrigin = process.env.BUYER_SITE_URL?.trim() || PUBLIC_SITE_ORIGIN,
): string | null {
  if (!configuredOrigin) return null;
  try {
    const site = new URL(configuredOrigin);
    if (
      site.protocol !== 'https:' ||
      site.username ||
      site.password ||
      site.hostname === 'localhost' ||
      site.hostname === '127.0.0.1' ||
      site.hostname === '[::1]'
    ) {
      return null;
    }
    return new URL(`/p/${publicId}`, site.origin).href;
  } catch {
    return null;
  }
}

/** Keep a shared plot selection when a buyer opens an older hostname. */
export function buyerViewShareUrl(publicId: string, currentAddress: string): string {
  const current = new URL(currentAddress);
  const shared = new URL(buyerShareUrl(publicId, PUBLIC_SITE_ORIGIN)!);
  shared.search = current.search;
  shared.hash = current.hash;
  return shared.href;
}
