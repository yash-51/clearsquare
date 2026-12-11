import 'server-only';
import { z } from 'zod';
import { deferHealthObservation } from '@/lib/supabase/health';
import type { Operation, OperationOutcome } from './model';

export function observeOperation(
  publicId: string,
  editionId: string | null,
  operation: Operation,
  outcome: OperationOutcome,
  elapsed?: number,
) {
  if (!z.uuid().safeParse(publicId).success) return;
  const responseMs =
    elapsed === undefined ? null : Math.max(0, Math.min(180000, Math.round(elapsed)));
  const result = outcome === 'ok' && responseMs !== null && responseMs >= 2000 ? 'slow' : outcome;
  const key = `operations/${publicId}/${editionId ?? 'current'}/${operation}/${result}`;
  deferHealthObservation(key, result === 'ok' ? 5 : 1, (client, signal) =>
    client
      .rpc('record_operation', {
        public_key: publicId,
        edition_id: editionId,
        operation_name: operation,
        operation_outcome: result,
        elapsed_ms: responseMs,
      })
      .abortSignal(signal),
  );
}
