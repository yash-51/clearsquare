import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import type { MapHealthStage, MapHealthOutcome } from './map-health-model';
import { deferHealthObservation } from '@/lib/supabase/health';

/** Record session readiness and failures only. The database also groups across server instances. */
export function observeMap(
  publicId: string,
  editionId: string,
  stage: MapHealthStage,
  outcome: MapHealthOutcome,
) {
  deferHealthObservation(`map/${editionId}/${stage}/${outcome}`, 1, (client, signal) =>
    client
      .rpc('record_map_health', {
        public_key: publicId,
        edition_id: editionId,
        map_stage: stage,
        map_outcome: outcome,
      })
      .abortSignal(signal),
  );
}

export async function getMapHealth(client: SupabaseClient<Database>, includeDetails = true) {
  const { data, error } = await client.rpc('map_health_report', {
    include_details: includeDetails,
  });
  return error ? null : data;
}
