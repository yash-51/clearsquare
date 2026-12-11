import { inventorySnapshotSchema } from '@/features/viewer/live-inventory-model';

export type CheckResult = 'ok' | 'protected' | 'missing' | 'unexpected' | 'unavailable' | 'skipped';
export type BuyerCheckTarget = { public_id: string; edition_id: string };
export type BuyerCheck = {
  checked_at: string;
  inventory_checked_at: string | null;
  link_result: CheckResult;
  inventory_result: CheckResult;
  link_streak: number;
  inventory_streak: number;
  link_ms: number;
  inventory_ms: number | null;
};

const maxResponseBytes = 4 * 1024 * 1024;

async function checkResponse(
  url: URL,
  inspect: (body: string) => boolean,
  fetcher: typeof fetch,
  stopAtMatch = false,
) {
  const start = performance.now();
  let result: CheckResult = 'unavailable';
  try {
    const response = await fetcher(url, {
      cache: 'no-store',
      redirect: 'manual',
      credentials: 'omit',
      signal: AbortSignal.timeout(8000),
    });
    const location = response.headers.get('location') ?? '';
    if (
      response.status === 401 ||
      response.status === 403 ||
      (response.status >= 300 &&
        response.status < 400 &&
        /(?:\/login\b|vercel\.com\/sso|\/sso\/)/i.test(location))
    ) {
      result = 'protected';
    } else if (response.status === 404) {
      result = 'missing';
    } else if (response.ok && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let received = 0,
        body = '';
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) {
            result = inspect(body + decoder.decode()) ? 'ok' : 'unexpected';
            break;
          }
          received += chunk.value.byteLength;
          if (received > maxResponseBytes) {
            await reader.cancel();
            result = 'unexpected';
            break;
          }
          body += decoder.decode(chunk.value, { stream: true });
          if (stopAtMatch && inspect(body)) {
            result = 'ok';
            await reader.cancel().catch(() => {});
            break;
          }
        }
      } finally {
        reader.releaseLock();
      }
      return { result, elapsed: Math.round(performance.now() - start) };
    } else if (response.status < 500) {
      result = 'unexpected';
    }
    await response.body?.cancel();
  } catch {
    result = 'unavailable';
  }
  return { result, elapsed: Math.round(performance.now() - start) };
}

export async function probeBuyerPage(
  buyerUrl: string,
  editionId: string,
  fetcher = fetch,
  allowLegacyMarkup = false,
) {
  const page = new URL(buyerUrl);
  let plotCount: number | null = null;
  const link = await checkResponse(
    page,
    (body) => {
      const viewer = body.match(/<main\b[^>]*\bdata-buyer-edition="([^"]+)"[^>]*>/i);
      if (!viewer && allowLegacyMarkup) {
        return /<main\b[^>]*\bdata-public="true"[^>]*>/i.test(body);
      }
      if (viewer?.[1] !== editionId) return false;
      const count = viewer[0].match(/\bdata-buyer-plots="(\d+)"/);
      plotCount = count ? Number(count[1]) : null;
      return true;
    },
    fetcher,
    true,
  );
  if (link.result === 'protected' || link.result === 'missing') return { link, inventory: null };

  const inventoryUrl = new URL(`${page.pathname}/inventory`, page.origin);
  inventoryUrl.searchParams.set('edition', editionId);
  const inventory = await checkResponse(
    inventoryUrl,
    (body) => {
      try {
        const snapshot = inventorySnapshotSchema.safeParse(JSON.parse(body));
        if (!snapshot.success) return false;
        const plots = snapshot.data.plots;
        return (
          plots.length > 0 &&
          (plotCount === null || plots.length === plotCount) &&
          new Set(plots.map((plot) => plot.id)).size === plots.length
        );
      } catch {
        return false;
      }
    },
    fetcher,
  );
  return { link, inventory };
}
