import { GoogleConnectionError } from './google-session';
import type { PreviewBudget } from './preview-model';
import { usageLabels } from './usage-model';
import type { MapFailure } from './map-failure';

/** Keep application limits distinct from a provider's own HTTP 429. */
export class MapAllowanceError extends GoogleConnectionError {
  constructor(readonly budget: PreviewBudget) {
    super('quota');
  }
}

/** Public responses expose a reason and reset delay, never counters or provider details. */
export function mapRequestFailure(error: unknown, now = Date.now()): MapFailure {
  if (error instanceof MapAllowanceError) {
    if (!error.budget.enabled || error.budget.blocked_by === 'paused')
      return { reason: 'paused', status: 503 };
    if (error.budget.blocked_by === 'minute') {
      const checkedAt = Date.parse(error.budget.checked_at);
      const reset = Math.floor(checkedAt / 60_000) * 60_000 + 61_000;
      return {
        reason: 'minute',
        status: 429,
        retryAfterSeconds: Number.isFinite(reset)
          ? Math.max(1, Math.min(61, Math.ceil((reset - now) / 1000)))
          : 60,
      };
    }
    return { reason: 'daily', status: 429 };
  }
  return error instanceof GoogleConnectionError && error.code === 'quota'
    ? { reason: 'provider', status: 429 }
    : { reason: 'unavailable', status: 503 };
}

export function mapFailureResponse(error: unknown, headers: HeadersInit = {}) {
  const failure = mapRequestFailure(error);
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Cache-Control', 'private, no-store');
  responseHeaders.set('X-Map-Error', failure.reason);
  if (failure.retryAfterSeconds)
    responseHeaders.set('Retry-After', String(failure.retryAfterSeconds));
  return new Response(null, { status: failure.status, headers: responseHeaders });
}
export function allowanceFeedback(error: unknown) {
  if (!(error instanceof MapAllowanceError)) return null;
  const budget = error.budget;
  const message = !budget.enabled
    ? 'Map and search requests are paused. Enable previews in the request controls.'
    : budget.blocked_by && budget.blocked_by !== 'minute' && budget.blocked_by !== 'paused'
      ? `${usageLabels[budget.blocked_by]} reached the daily allowance of ${budget.usage[budget.blocked_by].limit.toLocaleString('en-IN')} requests. It resets at 05:30 IST. Other categories retain their own daily allowances.`
      : `The shared limit of ${budget.minute_limit} requests per minute was reached. Wait a minute before trying again.`;
  return { message, budget };
}
