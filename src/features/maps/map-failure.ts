export type MapFailureReason = 'minute' | 'daily' | 'paused' | 'provider' | 'unavailable';
export type MapFailure = {
  reason: MapFailureReason;
  status: number;
  retryAfterSeconds?: number;
};
export type MapRecoveryIssue = { reason: MapFailureReason; retryAt?: number; automatic?: boolean };

export class MapRequestError extends Error {
  constructor(readonly failure: MapFailure) {
    super('Satellite imagery could not load.');
    this.name = 'MapRequestError';
  }
}

/** Only the ClearSquare minute limit supplies a shared cooldown. */
export function mapResponseError(response: Response): MapRequestError {
  const reason = response.headers.get('X-Map-Error');
  const seconds = Number(response.headers.get('Retry-After'));
  return new MapRequestError({
    reason:
      reason === 'minute' && response.status === 429
        ? 'minute'
        : reason === 'daily' || reason === 'paused' || reason === 'provider'
          ? reason
          : 'unavailable',
    status: response.status,
    ...(reason === 'minute' && response.status === 429
      ? { retryAfterSeconds: seconds > 0 && seconds <= 61 ? seconds : 60 }
      : {}),
  });
}

export function mapRecoveryMessage(issue: MapRecoveryIssue, remaining: number): string {
  switch (issue.reason) {
    case 'minute':
      return remaining > 0
        ? issue.automatic
          ? `Map is busy. Retrying automatically in ${remaining}s. You can keep exploring the plots.`
          : `Map is busy. Retry available in ${remaining}s. You can keep exploring the plots.`
        : issue.automatic
          ? 'Retrying satellite imagery… You can keep exploring the plots.'
          : 'The map request limit was reached. Retry the map or use Layout.';
    case 'daily':
      return 'Satellite imagery has reached today’s allowance. You can still use Layout.';
    case 'paused':
      return 'Satellite imagery is paused. You can still use Layout.';
    case 'provider':
      return 'The satellite provider is temporarily limiting requests. Retry the map or use Layout.';
    default:
      return 'Some imagery could not load. Retry the map or use Layout.';
  }
}
