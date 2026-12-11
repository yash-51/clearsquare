import 'server-only';
import { after } from 'next/server';
import { buyerShareUrl } from '@/features/publishing/buyer-share-url';
import { createHealthServerClient } from '@/lib/supabase/health';
import { probeBuyerPage, type BuyerCheckTarget } from './buyer-check';

type HealthClient = NonNullable<ReturnType<typeof createHealthServerClient>>;

export function buyerMonitorEnabled() {
  return Boolean(
    process.env.OPERATIONS_CHECK_SECRET?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_MAP_SERVER_KEY?.trim(),
  );
}

async function checkBuyer(client: HealthClient, target: BuyerCheckTarget) {
  const address = buyerShareUrl(target.public_id);
  if (!address) throw new Error('Invalid buyer site URL');
  const startedAt = new Date().toISOString();
  const allowLegacyMarkup =
    process.env.NODE_ENV === 'development' ||
    process.env.BUYER_CHECK_ALLOW_LEGACY_MARKUP === 'true';
  const { link, inventory } = await probeBuyerPage(
    address,
    target.edition_id,
    fetch,
    allowLegacyMarkup,
  );
  const { error } = await client
    .rpc('store_buyer_check', {
      public_key: target.public_id,
      edition_id: target.edition_id,
      started_at: startedAt,
      link_status: link.result,
      inventory_status: inventory?.result ?? 'skipped',
      link_elapsed: Math.min(link.elapsed, 30_000),
      inventory_elapsed: inventory ? Math.min(inventory.elapsed, 30_000) : null,
    })
    .abortSignal(AbortSignal.timeout(3000));
  if (error) throw new Error('Buyer check could not be stored');
}

export function checkAfterPublication(publicId: string, editionId: string) {
  if (!buyerMonitorEnabled()) return;
  const client = createHealthServerClient();
  if (!client) return;
  after(async () => {
    try {
      await checkBuyer(client, { public_id: publicId, edition_id: editionId });
    } catch {
      console.warn('Publication health check could not be recorded');
    }
  });
}

export async function runDueBuyerChecks({ scheduled = false } = {}) {
  const client = buyerMonitorEnabled() ? createHealthServerClient() : null;
  if (!client) throw new Error('Buyer checks are not configured');
  const { data, error } = await client
    .rpc('due_buyer_checks', {})
    .abortSignal(AbortSignal.timeout(3000));
  if (error) throw new Error('Buyer checks could not be listed');
  let writeErrors = 0;
  for (let index = 0; index < data.length; index += 4) {
    const results = await Promise.allSettled(
      data.slice(index, index + 4).map((target) => checkBuyer(client, target)),
    );
    writeErrors += results.filter((result) => result.status === 'rejected').length;
  }
  if (scheduled) {
    const { error: cleanupError } = await client
      .rpc('prune_health_events', {})
      .abortSignal(AbortSignal.timeout(3000));
    if (cleanupError) console.warn('Health event cleanup unavailable');
  }
  return { checked: data.length - writeErrors, writeErrors };
}
