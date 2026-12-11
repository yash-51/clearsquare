export type TransferSnapshot = {
  period_start: string;
  period_end: string;
  uncached_mb: number;
  cached_mb: number;
  recorded_at: string;
  current_period: boolean;
};

export type InfrastructureHealth = {
  storage_bytes: number;
  transfer: TransferSnapshot | null;
};

export function usageLevel(used: number, limit: number) {
  if (used >= limit) return 'reached';
  if (used >= limit * 0.8) return 'near';
  return 'within';
}
