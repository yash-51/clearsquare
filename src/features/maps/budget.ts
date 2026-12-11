import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { budgetSchema, type MapRequestKind } from './usage-model';
import { MapAllowanceError } from './request-errors';

export async function mapPreviewBudget(
  supabase: SupabaseClient<Database>,
  operation: 'status' | 'reserve' | 'enable' | 'disable',
  kind?: MapRequestKind,
) {
  const result = await supabase.rpc('map_preview_budget', {
    operation,
    request_kind: kind ?? null,
  });
  const parsed = budgetSchema.safeParse(result.data);
  if (result.error || !parsed.success)
    throw new Error('Map request controls are unavailable. Check migration 011.');
  return parsed.data;
}
export function guardMapRequest(supabase: SupabaseClient<Database>, kind: MapRequestKind) {
  return async () => {
    const budget = await mapPreviewBudget(supabase, 'reserve', kind);
    if (!budget.allowed) throw new MapAllowanceError(budget);
  };
}
